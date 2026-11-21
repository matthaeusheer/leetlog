import "server-only";
import Stripe from "stripe";

/** Server-only Stripe client (test-mode key until the real account is connected). */
export function createStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set (see .env.example)");
  return new Stripe(key);
}
