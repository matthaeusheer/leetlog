import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import {
  decidePlanUpdate,
  type Profile,
  profileLookup,
  subscriptionToSync,
} from "./plan-from-event";

const USER = "11111111-1111-1111-1111-111111111111";
const PERIOD_END = 1_800_000_000;
const NEXT_PERIOD_END = 1_802_592_000;
const iso = (s: number) => new Date(s * 1000).toISOString();

const profile = (over: Partial<Profile> = {}): Profile => ({
  user_id: USER,
  plan: "free",
  stripe_customer_id: null,
  stripe_subscription_id: null,
  current_period_end: null,
  ...over,
});
const pro = profile({
  plan: "pro",
  stripe_customer_id: "cus_1",
  stripe_subscription_id: "sub_1",
  current_period_end: iso(PERIOD_END),
});

const event = (type: string, object: object, id = "evt_1") =>
  ({ id, type, data: { object } }) as unknown as Stripe.Event;
const subscription = (over: object = {}) => ({
  id: "sub_1",
  customer: "cus_1",
  status: "active",
  items: { data: [{ current_period_end: PERIOD_END }] },
  ...over,
});
const proCheckout = event("checkout.session.completed", {
  mode: "subscription",
  client_reference_id: USER,
  customer: "cus_1",
  subscription: "sub_1",
  payment_status: "paid",
});
const lifetimeCheckout = event("checkout.session.completed", {
  mode: "payment",
  client_reference_id: USER,
  customer: "cus_1",
  payment_status: "paid",
});

describe("decidePlanUpdate", () => {
  it("Pro checkout sets Pro with Stripe ids and the period end", () => {
    const sub = subscription() as unknown as Stripe.Subscription;
    expect(decidePlanUpdate(proCheckout, profile(), { subscription: sub })).toEqual({
      profileUpdate: {
        plan: "pro",
        stripe_customer_id: "cus_1",
        stripe_subscription_id: "sub_1",
        current_period_end: iso(PERIOD_END),
      },
    });
  });

  it("Pro checkout accepts expanded customer and subscription objects", () => {
    const ev = event("checkout.session.completed", {
      mode: "subscription",
      client_reference_id: USER,
      customer: { id: "cus_1" },
      subscription: { id: "sub_1" },
      payment_status: "paid",
    });
    const sub = subscription() as unknown as Stripe.Subscription;
    expect(decidePlanUpdate(ev, profile(), { subscription: sub })).toMatchObject({
      profileUpdate: { plan: "pro", stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1" },
    });
  });

  it("renewal and other subscription updates refresh the period end", () => {
    const ev = event(
      "customer.subscription.updated",
      subscription({ items: { data: [{ current_period_end: NEXT_PERIOD_END }] } }),
    );
    expect(decidePlanUpdate(ev, pro)).toEqual({
      profileUpdate: { current_period_end: iso(NEXT_PERIOD_END) },
    });
  });

  it("a failed payment alone changes nothing: Pro stays active", () => {
    const ev = event("invoice.payment_failed", { customer: "cus_1", subscription: "sub_1" });
    expect(decidePlanUpdate(ev, pro)).toEqual({ ignore: expect.any(String) });
  });

  it("subscription deletion Lapses to Free, keeping the customer id and deleting nothing", () => {
    const result = decidePlanUpdate(event("customer.subscription.deleted", subscription()), pro);
    expect(result).toEqual({
      profileUpdate: { plan: "free", stripe_subscription_id: null, current_period_end: null },
    });
    expect(result).not.toHaveProperty("followUp");
  });

  it("Lifetime checkout for a Pro user sets Lifetime and cancels Pro now without proration", () => {
    expect(decidePlanUpdate(lifetimeCheckout, pro)).toEqual({
      profileUpdate: {
        plan: "lifetime",
        stripe_customer_id: "cus_1",
        stripe_subscription_id: null,
        current_period_end: null,
      },
      followUp: {
        type: "cancel_subscription",
        subscriptionId: "sub_1",
        prorate: false,
        invoiceNow: false,
      },
    });
  });

  it("Lifetime checkout for a Free user sets Lifetime with no follow-up", () => {
    const result = decidePlanUpdate(lifetimeCheckout, profile());
    expect(result).toMatchObject({ profileUpdate: { plan: "lifetime" } });
    expect(result).not.toHaveProperty("followUp");
  });

  it("a lapsed user with an old customer id and no subscription gets no follow-up", () => {
    const lapsed = profile({ stripe_customer_id: "cus_1" });
    expect(decidePlanUpdate(lifetimeCheckout, lapsed)).not.toHaveProperty("followUp");
  });

  it("the deletion Stripe sends after our own Lifetime cancel does not touch Lifetime", () => {
    const lifetime = profile({ plan: "lifetime", stripe_customer_id: "cus_1" });
    const ev = event("customer.subscription.deleted", subscription());
    expect(decidePlanUpdate(ev, lifetime)).toEqual({ ignore: expect.any(String) });
  });

  it("never downgrades Lifetime to Pro", () => {
    const lifetime = profile({ plan: "lifetime", stripe_customer_id: "cus_1" });
    const sub = subscription() as unknown as Stripe.Subscription;
    expect(decidePlanUpdate(proCheckout, lifetime, { subscription: sub })).toEqual({
      ignore: expect.any(String),
    });
  });

  it.each([
    [
      "an unpaid Lifetime checkout",
      event("checkout.session.completed", {
        mode: "payment",
        client_reference_id: USER,
        customer: "cus_1",
        payment_status: "unpaid",
      }),
    ],
    [
      "a checkout without a user reference",
      event("checkout.session.completed", {
        mode: "payment",
        client_reference_id: null,
        customer: "cus_1",
        payment_status: "paid",
      }),
    ],
    [
      "a setup-mode checkout",
      event("checkout.session.completed", {
        mode: "setup",
        client_reference_id: USER,
        customer: "cus_1",
      }),
    ],
    [
      "a subscription update for another subscription",
      event("customer.subscription.updated", subscription({ id: "sub_other" })),
    ],
    ["an unknown event type", event("charge.refunded", { id: "ch_1" })],
  ])("ignores %s", (_name, ev) => {
    expect(decidePlanUpdate(ev, pro)).toEqual({ ignore: expect.any(String) });
  });

  it("ignores a Pro checkout whose subscription could not be loaded", () => {
    expect(decidePlanUpdate(proCheckout, profile())).toEqual({ ignore: expect.any(String) });
  });
});

describe("profileLookup", () => {
  it("finds the user of a checkout by client_reference_id", () => {
    expect(profileLookup(proCheckout)).toEqual({ userId: USER });
  });

  it("ignores a checkout started on another site sharing the Stripe account", () => {
    // Test and Production share one Stripe sandbox, and the Personas have the same ids in both.
    const from = (site: string) =>
      event("checkout.session.completed", {
        ...proCheckout.data.object,
        metadata: { site },
      } as Stripe.Checkout.Session);
    const own = "https://leetlog-prod.vercel.app";
    expect(profileLookup(from(own), own)).toEqual({ userId: USER });
    expect(profileLookup(from("https://leetlog-test.vercel.app"), own)).toBeNull();
    // Sessions from before the tag, and callers that do not know their site, still match.
    expect(profileLookup(proCheckout, own)).toEqual({ userId: USER });
    expect(profileLookup(from("https://leetlog-test.vercel.app"))).toEqual({ userId: USER });
  });

  it("finds the profile of subscription events by subscription id", () => {
    expect(profileLookup(event("customer.subscription.updated", subscription()))).toEqual({
      subscriptionId: "sub_1",
    });
    expect(profileLookup(event("customer.subscription.deleted", subscription()))).toEqual({
      subscriptionId: "sub_1",
    });
  });

  it("needs no profile for failed payments and unknown events", () => {
    expect(profileLookup(event("invoice.payment_failed", { subscription: "sub_1" }))).toBeNull();
    expect(profileLookup(event("charge.refunded", {}))).toBeNull();
  });
});

describe("subscriptionToSync", () => {
  it("names the subscription a Pro checkout needs loaded, and only that", () => {
    expect(subscriptionToSync(proCheckout)).toBe("sub_1");
    expect(subscriptionToSync(lifetimeCheckout)).toBeNull();
    expect(subscriptionToSync(event("customer.subscription.updated", subscription()))).toBeNull();
  });
});
