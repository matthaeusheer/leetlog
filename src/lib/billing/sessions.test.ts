import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { createCheckoutUrl, createPortalUrl, type ProfileStore } from "./sessions";

const prices = { pro: "price_pro", lifetime: "price_life" };
const base = { userId: "user-1", email: "a@b.c", origin: "https://app.test", prices };

function fakeStripe() {
  return {
    customers: {
      create: vi.fn(async () => ({ id: "cus_new" })),
      del: vi.fn(async () => ({})),
    },
    checkout: {
      sessions: {
        create: vi.fn(async (_params: Stripe.Checkout.SessionCreateParams) => ({
          url: "https://checkout.test/s",
        })),
      },
    },
    billingPortal: { sessions: { create: vi.fn(async () => ({ url: "https://portal.test/s" })) } },
  };
}
const asStripe = (fake: ReturnType<typeof fakeStripe>) => fake as unknown as Stripe;

function fakeStore(
  profile: { plan: string; stripe_customer_id: string | null } | null,
  claim: (id: string) => Promise<string> = async (id) => id,
): ProfileStore {
  return {
    load: async () => profile,
    claim: vi.fn(async (_user: string, id: string) => claim(id)),
  };
}

describe("createCheckoutUrl", () => {
  it("Pro: subscription-mode session for the user, creating and recording the customer", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "free", stripe_customer_id: null });
    const result = await createCheckoutUrl(asStripe(stripe), store, { ...base, plan: "pro" });
    expect(result).toEqual({ ok: true, url: "https://checkout.test/s" });
    expect(stripe.customers.create).toHaveBeenCalledOnce();
    expect(store.claim).toHaveBeenCalledWith("user-1", "cus_new");
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "subscription",
        customer: "cus_new",
        client_reference_id: "user-1",
        metadata: { site: "https://app.test" },
        line_items: [{ price: "price_pro", quantity: 1 }],
        success_url: "https://app.test/account?checkout=success",
        cancel_url: "https://app.test/account?checkout=cancelled",
      }),
    );
  });

  it("Lifetime: payment-mode session reusing the existing customer, no custom text for Free", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "free", stripe_customer_id: "cus_old" });
    await createCheckoutUrl(asStripe(stripe), store, { ...base, plan: "lifetime" });
    expect(stripe.customers.create).not.toHaveBeenCalled();
    const params = stripe.checkout.sessions.create.mock
      .calls[0]?.[0] as Stripe.Checkout.SessionCreateParams;
    expect(params).toMatchObject({ mode: "payment", customer: "cus_old" });
    expect(params.custom_text).toBeUndefined();
  });

  it("Lifetime for a Pro subscriber carries the no-refund notice", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "pro", stripe_customer_id: "cus_old" });
    await createCheckoutUrl(asStripe(stripe), store, { ...base, plan: "lifetime" });
    const params = stripe.checkout.sessions.create.mock
      .calls[0]?.[0] as Stripe.Checkout.SessionCreateParams;
    expect((params.custom_text?.submit as { message: string } | undefined)?.message).toMatch(
      /not refunded/i,
    );
  });

  it("loses a customer-creation race: uses the winner's id and deletes its own orphan", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "free", stripe_customer_id: null }, async () => "cus_winner");
    await createCheckoutUrl(asStripe(stripe), store, { ...base, plan: "pro" });
    expect(stripe.customers.del).toHaveBeenCalledWith("cus_new");
    expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ customer: "cus_winner" }),
    );
  });

  it("never touches Stripe for a Lifetime user", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "lifetime", stripe_customer_id: null });
    for (const plan of ["pro", "lifetime"] as const) {
      const result = await createCheckoutUrl(asStripe(stripe), store, { ...base, plan });
      expect(result.ok).toBe(false);
    }
    expect(stripe.customers.create).not.toHaveBeenCalled();
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("Pro user asking for Pro gets the portal instead of a second subscription", async () => {
    const stripe = fakeStripe();
    const store = fakeStore({ plan: "pro", stripe_customer_id: "cus_old" });
    const result = await createCheckoutUrl(asStripe(stripe), store, { ...base, plan: "pro" });
    expect(result).toEqual({ ok: true, url: "https://portal.test/s" });
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("fails cleanly when the profile is missing", async () => {
    const result = await createCheckoutUrl(asStripe(fakeStripe()), fakeStore(null), {
      ...base,
      plan: "pro",
    });
    expect(result.ok).toBe(false);
  });
});

describe("createPortalUrl", () => {
  it("opens a portal session returning to the account page", async () => {
    const stripe = fakeStripe();
    const result = await createPortalUrl(
      asStripe(stripe),
      fakeStore({ plan: "pro", stripe_customer_id: "cus_1" }),
      { userId: "user-1", origin: "https://app.test" },
    );
    expect(result).toEqual({ ok: true, url: "https://portal.test/s" });
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith({
      customer: "cus_1",
      return_url: "https://app.test/account",
    });
  });

  it("refuses a user without a Stripe customer", async () => {
    const stripe = fakeStripe();
    const result = await createPortalUrl(
      asStripe(stripe),
      fakeStore({ plan: "lifetime", stripe_customer_id: null }),
      { userId: "user-1", origin: "https://app.test" },
    );
    expect(result.ok).toBe(false);
    expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });
});
