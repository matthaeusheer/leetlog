import type Stripe from "stripe";

export type Verified = { ok: true; event: Stripe.Event } | { ok: false };

/**
 * Verifies a webhook's signature over the raw body (5 minute tolerance).
 * Any failure, including a missing header, is just `{ ok: false }`.
 */
export function verifyWebhook(
  stripe: Stripe,
  rawBody: string,
  signature: string | null,
  secret: string,
): Verified {
  if (!signature) return { ok: false };
  try {
    return { ok: true, event: stripe.webhooks.constructEvent(rawBody, signature, secret) };
  } catch {
    return { ok: false };
  }
}
