import Stripe from "stripe";
import { createStripe } from "@/lib/stripe/client";
import { paymentFromEvent } from "@/lib/stripe/payment-from-event";
import {
  decidePlanUpdate,
  type Profile,
  profileLookup,
  subscriptionToSync,
} from "@/lib/stripe/plan-from-event";
import { verifyWebhook } from "@/lib/stripe/verify";
import { createAdminClient } from "@/lib/supabase/admin";
import { upgradedPlan } from "@/lib/telemetry/funnel";
import { captureError, track } from "@/lib/telemetry/server";

const PROFILE_COLUMNS =
  "user_id, plan, stripe_customer_id, stripe_subscription_id, current_period_end";

/**
 * Stripe webhook: verify, dedupe, decide (pure), follow up, write, record the
 * Payment, record the event.
 *
 * Ordering makes a failure at any step safely retryable (we answer 500 and
 * Stripe re-sends): the Stripe follow-up runs before the profile write, because
 * the write clears the subscription id that the follow-up needs; the event id
 * is recorded last, so an event that failed midway is processed again. Every
 * step is idempotent (cancelling an already-cancelled subscription is fine; a
 * Payment is inserted once per Stripe object).
 */
/** This deployment's origin, as checkouts record it in `metadata.site` (sessions.ts). */
function ownSite(): string | undefined {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  return url ? new URL(url).origin : undefined;
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("webhook secret not configured", { status: 500 });

  // Signature verification needs the exact raw body.
  const rawBody = await request.text();
  const stripe = createStripe();
  const verified = verifyWebhook(stripe, rawBody, request.headers.get("stripe-signature"), secret);
  if (!verified.ok) return new Response("invalid signature", { status: 400 });
  const { event } = verified;

  const db = createAdminClient();
  const record = async () => {
    const { error } = await db
      .from("stripe_events")
      .upsert({ id: event.id, type: event.type }, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
  };

  try {
    const { data: seen, error: seenError } = await db
      .from("stripe_events")
      .select("id")
      .eq("id", event.id)
      .maybeSingle();
    if (seenError) throw seenError;
    if (seen) return Response.json({ received: true, duplicate: true });

    const lookup = profileLookup(event, ownSite());
    if (!lookup) {
      await record();
      return Response.json({ received: true, ignored: true });
    }

    const query = db.from("profiles").select(PROFILE_COLUMNS);
    const { data: profile, error: profileError } = await ("userId" in lookup
      ? query.eq("user_id", lookup.userId)
      : query.eq("stripe_subscription_id", lookup.subscriptionId)
    ).maybeSingle<Profile>();
    if (profileError) throw profileError;
    if (!profile) {
      // E.g. a subscription of someone we do not know. Nothing to update.
      await record();
      return Response.json({ received: true, ignored: true });
    }

    const subscriptionId = subscriptionToSync(event);
    const subscription = subscriptionId
      ? await stripe.subscriptions.retrieve(subscriptionId)
      : undefined;
    const decision = decidePlanUpdate(event, profile, { subscription });

    // Money received (a paid checkout or a Pro renewal), whether or not the Plan changes.
    const payment = paymentFromEvent(event, profile);
    const recordPayment = async () => {
      if (!payment) return;
      const { error } = await db
        .from("payments")
        .upsert(
          { ...payment, user_id: profile.user_id },
          { onConflict: "stripe_object_id", ignoreDuplicates: true },
        );
      if (error) throw error;
    };

    if ("ignore" in decision) {
      await recordPayment();
      await record();
      return Response.json({ received: true, ignored: true, payment: Boolean(payment) });
    }

    if (decision.followUp) {
      try {
        await stripe.subscriptions.cancel(decision.followUp.subscriptionId, {
          prorate: decision.followUp.prorate,
          invoice_now: decision.followUp.invoiceNow,
        });
      } catch (error) {
        const alreadyGone =
          error instanceof Stripe.errors.StripeError && error.code === "resource_missing";
        if (!alreadyGone) throw error;
      }
    }

    const { error: updateError } = await db
      .from("profiles")
      .update(decision.profileUpdate)
      .eq("user_id", profile.user_id);
    if (updateError) throw updateError;

    await recordPayment();
    await record();
    const upgraded = upgradedPlan(profile.plan, decision.profileUpdate);
    if (upgraded) await track("plan_upgraded", { plan: upgraded });
    return Response.json({ received: true });
  } catch (error) {
    console.error("stripe webhook failed", event.id, event.type, error);
    await captureError(error, { source: "stripe-webhook" });
    return new Response("webhook handler failed", { status: 500 });
  }
}
