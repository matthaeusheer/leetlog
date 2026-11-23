import type Stripe from "stripe";
import { billingView, type CheckoutPlan, checkoutDecision } from "./policy";

/** What the Stripe-facing code needs from the database (backed by the admin client). */
export type ProfileStore = {
  load(userId: string): Promise<{ plan: string; stripe_customer_id: string | null } | null>;
  /**
   * Records the customer id only if none is stored yet (conditional update) and
   * returns the id that ends up stored, which is the other writer's id if we lost a race.
   */
  claim(userId: string, customerId: string): Promise<string>;
};

export type SessionResult = { ok: true; url: string } | { ok: false; error: string };

const NO_REFUND_NOTICE =
  "You have an active Pro subscription. Buying Lifetime cancels it immediately, and the remaining Pro time you have already paid for is not refunded.";

async function ensureCustomer(
  stripe: Stripe,
  store: ProfileStore,
  userId: string,
  email: string | undefined,
  existing: string | null,
): Promise<string> {
  if (existing) return existing;
  const created = await stripe.customers.create({ email, metadata: { supabase_user_id: userId } });
  const stored = await store.claim(userId, created.id);
  if (stored !== created.id) {
    // Another request created the customer first; ours is an unused orphan.
    await stripe.customers.del(created.id).catch(() => {});
  }
  return stored;
}

export async function createPortalUrl(
  stripe: Stripe,
  store: ProfileStore,
  input: { userId: string; origin: string },
): Promise<SessionResult> {
  const profile = await store.load(input.userId);
  if (!profile || !billingView(profile).showPortal || !profile.stripe_customer_id) {
    return { ok: false, error: "There is no billing account to manage yet." };
  }
  const session = await stripe.billingPortal.sessions.create({
    customer: profile.stripe_customer_id,
    return_url: `${input.origin}/account`,
  });
  return { ok: true, url: session.url };
}

export async function createCheckoutUrl(
  stripe: Stripe,
  store: ProfileStore,
  input: {
    userId: string;
    email?: string;
    plan: CheckoutPlan;
    origin: string;
    prices: Record<CheckoutPlan, string>;
  },
): Promise<SessionResult> {
  const profile = await store.load(input.userId);
  if (!profile) return { ok: false, error: "Your account could not be loaded." };

  const decision = checkoutDecision(profile, input.plan);
  if (decision.kind === "reject") return { ok: false, error: decision.reason };
  if (decision.kind === "portal") return createPortalUrl(stripe, store, input);

  const customer = await ensureCustomer(
    stripe,
    store,
    input.userId,
    input.email,
    profile.stripe_customer_id,
  );
  const session = await stripe.checkout.sessions.create({
    mode: input.plan === "pro" ? "subscription" : "payment",
    customer,
    client_reference_id: input.userId,
    // Test and Production share one Stripe sandbox during the beta: the webhook only acts on
    // checkouts from its own site (plan-from-event.ts, profileLookup).
    metadata: { site: input.origin },
    line_items: [{ price: input.prices[input.plan], quantity: 1 }],
    success_url: `${input.origin}/account?checkout=success`,
    cancel_url: `${input.origin}/account?checkout=cancelled`,
    ...(input.plan === "lifetime" && billingView(profile).lifetimeNotice
      ? { custom_text: { submit: { message: NO_REFUND_NOTICE } } }
      : {}),
  });
  if (!session.url) return { ok: false, error: "Stripe did not return a checkout page." };
  return { ok: true, url: session.url };
}
