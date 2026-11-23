import type Stripe from "stripe";
import { type Profile, renewedSubscription } from "./plan-from-event";

/**
 * Pure decision of the Stripe webhook: which events are a Payment (GLOSSARY: money received
 * through Stripe; a first Pro payment, a Pro renewal or a Lifetime purchase), recorded once in
 * `public.payments`, keyed by the Stripe object id.
 *
 * The caller has already mapped the event to `profile` with `profileLookup`, which drops
 * checkouts of other environments (Test and Production share one Stripe sandbox). The
 * profile is checked once more here, so an event never records a Payment for someone else.
 *
 *  - `checkout.session.completed`, paid: the first payment, Pro (`mode: subscription`) or
 *    Lifetime (`mode: payment`). Recorded even when the Plan does not change: money was taken.
 *  - `invoice.paid` with billing reason `subscription_cycle`: a Pro renewal of the profile's
 *    current subscription. The first invoice (`subscription_create`) is its checkout's Payment.
 * Amounts are in the smallest currency unit; a Payment of 0 is not one.
 */

export type Payment = {
  /** The Checkout Session id (`cs_...`) or the invoice id (`in_...`). */
  stripe_object_id: string;
  plan: "pro" | "lifetime";
  kind: "first" | "renewal";
  amount: number;
  currency: string;
  paid_at: string;
};

const isoOf = (seconds: number) => new Date(seconds * 1000).toISOString();

export function paymentFromEvent(event: Stripe.Event, profile: Profile): Payment | null {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.client_reference_id !== profile.user_id) return null;
      if (session.payment_status !== "paid") return null;
      const plan =
        session.mode === "subscription" ? "pro" : session.mode === "payment" ? "lifetime" : null;
      const amount = session.amount_total;
      if (!plan || !amount || !session.currency) return null;
      return {
        stripe_object_id: session.id,
        plan,
        kind: "first",
        amount,
        currency: session.currency,
        paid_at: isoOf(event.created),
      };
    }

    case "invoice.paid": {
      const invoice = event.data.object;
      const subscriptionId = renewedSubscription(invoice);
      if (!subscriptionId || subscriptionId !== profile.stripe_subscription_id) return null;
      if (!invoice.id || !invoice.amount_paid) return null;
      return {
        stripe_object_id: invoice.id,
        plan: "pro",
        kind: "renewal",
        amount: invoice.amount_paid,
        currency: invoice.currency,
        paid_at: isoOf(invoice.status_transitions?.paid_at ?? event.created),
      };
    }

    default:
      return null;
  }
}
