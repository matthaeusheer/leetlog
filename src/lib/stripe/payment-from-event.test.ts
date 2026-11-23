import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { paymentFromEvent } from "./payment-from-event";
import { decidePlanUpdate, type Profile, profileLookup } from "./plan-from-event";

const USER = "11111111-1111-1111-1111-111111111111";
const CREATED = 1_800_000_000;
const iso = (s: number) => new Date(s * 1000).toISOString();

const profile = (over: Partial<Profile> = {}): Profile => ({
  user_id: USER,
  plan: "pro",
  stripe_customer_id: "cus_1",
  stripe_subscription_id: "sub_1",
  current_period_end: null,
  ...over,
});

const event = (type: string, object: object) =>
  ({ id: "evt_1", type, created: CREATED, data: { object } }) as unknown as Stripe.Event;

const checkout = (over: object = {}) =>
  event("checkout.session.completed", {
    id: "cs_1",
    mode: "subscription",
    client_reference_id: USER,
    customer: "cus_1",
    subscription: "sub_1",
    payment_status: "paid",
    amount_total: 500,
    currency: "usd",
    ...over,
  });

// API 2026-11-18: an invoice names its subscription under parent.subscription_details.
const invoice = (over: object = {}, subscription: unknown = "sub_1") =>
  event("invoice.paid", {
    id: "in_1",
    billing_reason: "subscription_cycle",
    amount_paid: 500,
    currency: "usd",
    status_transitions: { paid_at: CREATED + 60 },
    parent: { type: "subscription_details", subscription_details: { subscription } },
    ...over,
  });

describe("paymentFromEvent", () => {
  it("a paid Pro checkout is the first Pro payment", () => {
    expect(paymentFromEvent(checkout(), profile({ plan: "free" }))).toEqual({
      stripe_object_id: "cs_1",
      plan: "pro",
      kind: "first",
      amount: 500,
      currency: "usd",
      paid_at: iso(CREATED),
    });
  });

  it("a paid Lifetime checkout is a first payment for Lifetime", () => {
    const ev = checkout({ mode: "payment", subscription: null, amount_total: 10000 });
    expect(paymentFromEvent(ev, profile({ plan: "free" }))).toEqual({
      stripe_object_id: "cs_1",
      plan: "lifetime",
      kind: "first",
      amount: 10000,
      currency: "usd",
      paid_at: iso(CREATED),
    });
  });

  it("counts money received even when the Plan does not change", () => {
    // A Pro checkout by a Lifetime user leaves the Plan alone, but Stripe took the money.
    expect(paymentFromEvent(checkout(), profile({ plan: "lifetime" }))).toMatchObject({
      plan: "pro",
      amount: 500,
    });
  });

  it("an invoice paid for a subscription cycle is a Pro renewal", () => {
    expect(paymentFromEvent(invoice(), profile())).toEqual({
      stripe_object_id: "in_1",
      plan: "pro",
      kind: "renewal",
      amount: 500,
      currency: "usd",
      paid_at: iso(CREATED + 60),
    });
  });

  it("a renewal accepts an expanded subscription and falls back to the event time", () => {
    const ev = invoice({ status_transitions: { paid_at: null } }, { id: "sub_1" });
    expect(paymentFromEvent(ev, profile())).toMatchObject({ paid_at: iso(CREATED) });
  });

  it.each([
    ["an unpaid checkout", checkout({ payment_status: "unpaid" })],
    ["a checkout that needed no payment", checkout({ payment_status: "no_payment_required" })],
    ["a checkout of amount 0", checkout({ amount_total: 0 })],
    ["a checkout without an amount", checkout({ amount_total: null })],
    ["a setup-mode checkout", checkout({ mode: "setup" })],
    ["a checkout of another user", checkout({ client_reference_id: "someone-else" })],
    // The first Pro payment is already counted by its checkout.
    ["the first invoice of a subscription", invoice({ billing_reason: "subscription_create" })],
    ["a proration invoice", invoice({ billing_reason: "subscription_update" })],
    ["a manual invoice", invoice({ billing_reason: "manual", parent: null })],
    ["a renewal of amount 0", invoice({ amount_paid: 0 })],
    ["a renewal of another subscription", invoice({}, "sub_other")],
    ["an invoice without a subscription", invoice({ parent: null })],
    ["a subscription update", event("customer.subscription.updated", { id: "sub_1" })],
    ["a failed invoice", event("invoice.payment_failed", { id: "in_1" })],
    ["an unknown event", event("charge.refunded", { id: "ch_1" })],
  ])("records no Payment for %s", (_name, ev) => {
    expect(paymentFromEvent(ev, profile())).toBeNull();
  });
});

describe("invoice.paid in the webhook's other decisions", () => {
  it("finds the profile of a renewal by its subscription id", () => {
    expect(profileLookup(invoice())).toEqual({ subscriptionId: "sub_1" });
    expect(profileLookup(invoice({}, { id: "sub_1" }))).toEqual({ subscriptionId: "sub_1" });
  });

  it("needs no profile for other paid invoices", () => {
    expect(profileLookup(invoice({ billing_reason: "subscription_create" }))).toBeNull();
    expect(profileLookup(invoice({ parent: null }))).toBeNull();
  });

  it("changes no Plan", () => {
    expect(decidePlanUpdate(invoice(), profile())).toEqual({ ignore: expect.any(String) });
  });
});
