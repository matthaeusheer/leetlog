import "server-only";

/** True when the Stripe key is a test-mode key: payments use test cards and move no money. */
export function isStripeTestMode(key: string | undefined = process.env.STRIPE_SECRET_KEY) {
  return Boolean(key && /^(sk|rk)_test_/.test(key));
}
