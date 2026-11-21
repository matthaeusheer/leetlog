/** What a profile may buy and see. Pure: no Stripe, no database. */

export type CheckoutPlan = "pro" | "lifetime";
export type BillingProfile = { plan: string; stripe_customer_id: string | null };

/** Strict allow-list parse of untrusted input (form field, query parameter). */
export function parseCheckoutPlan(value: unknown): CheckoutPlan | null {
  return value === "pro" || value === "lifetime" ? value : null;
}

export type CheckoutDecision =
  | { kind: "checkout" }
  | { kind: "portal" }
  | { kind: "reject"; reason: string };

export function checkoutDecision(profile: BillingProfile, plan: CheckoutPlan): CheckoutDecision {
  switch (profile.plan) {
    case "free":
      return { kind: "checkout" };
    case "pro":
      // A Pro subscriber manages Pro in the portal; only Lifetime is a new purchase.
      return plan === "pro" ? { kind: "portal" } : { kind: "checkout" };
    case "lifetime":
      return { kind: "reject", reason: "You already have Lifetime." };
    default:
      return { kind: "reject", reason: "Your Plan could not be determined." };
  }
}

const LABELS: Record<string, string> = { free: "Free", pro: "Pro", lifetime: "Lifetime" };

export function billingView(profile: BillingProfile) {
  return {
    label: LABELS[profile.plan] ?? "Unknown",
    canBuyPro: checkoutDecision(profile, "pro").kind === "checkout",
    canBuyLifetime: checkoutDecision(profile, "lifetime").kind === "checkout",
    showPortal: profile.stripe_customer_id !== null,
    /** Buying Lifetime as a Pro subscriber cancels Pro without a refund of the remaining time. */
    lifetimeNotice: profile.plan === "pro",
  };
}

/**
 * The origin that Stripe redirects back to. Configuration wins (a Host header
 * is attacker-influenced); the request host is trusted only outside production.
 */
export function appOrigin(input: {
  siteUrl?: string;
  vercelUrl?: string;
  host?: string | null;
  proto?: string | null;
  production?: boolean;
}): string {
  const fromConfig = input.siteUrl || (input.vercelUrl ? `https://${input.vercelUrl}` : "");
  if (fromConfig) {
    const url = new URL(fromConfig);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Site URL must be http(s)");
    }
    return url.origin;
  }
  if (input.production !== false) {
    throw new Error("NEXT_PUBLIC_SITE_URL is not set (see .env.example)");
  }
  const proto = input.proto === "https" ? "https" : "http";
  if (!input.host || !/^[a-z0-9.-]+(:\d{1,5})?$/i.test(input.host)) {
    throw new Error("Invalid request host");
  }
  return `${proto}://${input.host}`;
}
