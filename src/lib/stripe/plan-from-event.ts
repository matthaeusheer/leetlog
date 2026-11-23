import type Stripe from "stripe";

/**
 * Pure decision logic of the Stripe webhook: (verified event, current profile)
 * -> what to write to `profiles` and which follow-up Stripe call to make.
 * No I/O here; the route handler does the loading, calling and writing.
 *
 * Contract with Checkout (ticket #23 must create sessions that match):
 *  - `client_reference_id` = the Supabase user id (this is how a checkout maps to a user).
 *  - Pro      = a Checkout Session with `mode: "subscription"` (price STRIPE_PRICE_PRO).
 *  - Lifetime = a Checkout Session with `mode: "payment"`      (price STRIPE_PRICE_LIFETIME).
 *  - The session must have a Stripe customer (pass `customer`; create it on first purchase).
 *  - `metadata.site` = the origin of the site that started it. Environments may share one Stripe
 *    account (and the Personas share ids across them), so a webhook ignores other sites' checkouts.
 * The Plan is decided by the session mode, which only Stripe sets; price ids are only
 * used when creating sessions, never here.
 */

export type Profile = {
  user_id: string;
  plan: "free" | "pro" | "lifetime";
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
};

export type ProfileUpdate = Partial<Omit<Profile, "user_id">>;

export type FollowUp = {
  type: "cancel_subscription";
  subscriptionId: string;
  prorate: false;
  invoiceNow: false;
};

export type Decision = { ignore: string } | { profileUpdate: ProfileUpdate; followUp?: FollowUp };

type Context = { subscription?: Stripe.Subscription };
type Lookup = { userId: string } | { subscriptionId: string };

const idOf = (ref: string | { id: string } | null | undefined): string | null =>
  typeof ref === "string" ? ref : (ref?.id ?? null);

/**
 * The subscription a renewal invoice (billing reason `subscription_cycle`) belongs to, else null.
 * Since API 2025-03-31 an invoice names its subscription under `parent.subscription_details`.
 */
export function renewedSubscription(invoice: Stripe.Invoice): string | null {
  if (invoice.billing_reason !== "subscription_cycle") return null;
  return idOf(invoice.parent?.subscription_details?.subscription);
}

/** Latest period end across a subscription's items, as an ISO timestamp. */
export function periodEndOf(subscription: Stripe.Subscription): string | null {
  const ends = subscription.items.data.map((item) => item.current_period_end);
  return ends.length ? new Date(Math.max(...ends) * 1000).toISOString() : null;
}

/**
 * Which profile an event is about, or null when it never needs one. `ownSite` is this
 * deployment's origin: a checkout tagged with another site belongs to another environment.
 * Subscription events and renewals need no such check: their subscription id is unique to one
 * environment.
 */
export function profileLookup(event: Stripe.Event, ownSite?: string): Lookup | null {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const site = session.metadata?.site;
      if (ownSite && site && site !== ownSite) return null;
      return session.client_reference_id ? { userId: session.client_reference_id } : null;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return { subscriptionId: event.data.object.id };
    case "invoice.paid": {
      // Only renewals need a profile (for their Payment); a first invoice is counted by its checkout.
      const subscriptionId = renewedSubscription(event.data.object);
      return subscriptionId ? { subscriptionId } : null;
    }
    default:
      return null;
  }
}

/** The subscription a Pro checkout needs loaded (for its period end), else null. */
export function subscriptionToSync(event: Stripe.Event): string | null {
  if (event.type !== "checkout.session.completed") return null;
  const session = event.data.object;
  return session.mode === "subscription" ? idOf(session.subscription) : null;
}

export function decidePlanUpdate(
  event: Stripe.Event,
  profile: Profile,
  context: Context = {},
): Decision {
  switch (event.type) {
    case "checkout.session.completed":
      return decideCheckout(event.data.object, profile, context);

    case "customer.subscription.updated": {
      const subscription = event.data.object;
      if (profile.stripe_subscription_id !== subscription.id)
        return { ignore: "not the user's current subscription" };
      return { profileUpdate: { current_period_end: periodEndOf(subscription) } };
    }

    case "customer.subscription.deleted": {
      // Lapse: back to Free. Keeps the customer id; deletes no data.
      if (profile.stripe_subscription_id !== event.data.object.id)
        return { ignore: "not the user's current subscription" };
      return {
        profileUpdate: { plan: "free", stripe_subscription_id: null, current_period_end: null },
      };
    }

    case "invoice.payment_failed":
      // Pro stays active while Stripe retries; it only Lapses on subscription deletion.
      return { ignore: "payment failure alone does not change the Plan" };

    case "invoice.paid":
      // A renewal keeps Pro; its new period end arrives with customer.subscription.updated.
      // The route still records its Payment (payment-from-event.ts).
      return { ignore: "a paid invoice does not change the Plan" };

    default:
      return { ignore: `unhandled event type ${event.type}` };
  }
}

function decideCheckout(
  session: Stripe.Checkout.Session,
  profile: Profile,
  { subscription }: Context,
): Decision {
  if (!session.client_reference_id) return { ignore: "checkout has no user reference" };
  const customerId = idOf(session.customer) ?? profile.stripe_customer_id;

  if (session.mode === "subscription") {
    if (profile.plan === "lifetime") return { ignore: "Lifetime is never downgraded to Pro" };
    const subscriptionId = idOf(session.subscription);
    if (!subscriptionId || subscription?.id !== subscriptionId)
      return { ignore: "Pro checkout without a loaded subscription" };
    return {
      profileUpdate: {
        plan: "pro",
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        current_period_end: periodEndOf(subscription),
      },
    };
  }

  if (session.mode === "payment") {
    if (session.payment_status !== "paid") return { ignore: "Lifetime payment not paid" };
    const hasPro = profile.plan === "pro" && profile.stripe_subscription_id;
    return {
      profileUpdate: {
        plan: "lifetime",
        stripe_customer_id: customerId,
        stripe_subscription_id: null,
        current_period_end: null,
      },
      ...(hasPro && {
        followUp: {
          type: "cancel_subscription" as const,
          subscriptionId: hasPro,
          prorate: false as const,
          invoiceNow: false as const,
        },
      }),
    };
  }

  return { ignore: `unsupported checkout mode ${session.mode}` };
}
