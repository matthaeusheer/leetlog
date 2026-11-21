/** One Plan as the pricing section shows it. Prices are USD. */
export type Plan = {
  name: "Free" | "Pro" | "Lifetime";
  price: string;
  cadence: string;
  features: readonly string[];
  cta: string;
  recommended?: boolean;
};

const SIGNUP_HREF = "/login?mode=signup";

/**
 * Where a Plan's call to action leads. Free is plain sign-up (no card). Pro and
 * Lifetime lead to `/checkout?plan=...`: straight there when signed in, else via
 * sign-up with that path as `next`, which every sign-in hop already validates
 * (`safeNext`) and which `/checkout` re-validates against its own Plan allow-list.
 */
export function planCtaHref(name: Plan["name"], { signedIn }: { signedIn: boolean }): string {
  if (name === "Free") return SIGNUP_HREF;
  const checkout = `/checkout?plan=${name === "Pro" ? "pro" : "lifetime"}`;
  return signedIn ? checkout : `${SIGNUP_HREF}&next=${encodeURIComponent(checkout)}`;
}

/** The Plans to show: a Lifetime user is never offered Pro. `userPlan` is null for visitors. */
export function visiblePlans(userPlan: string | null): readonly Plan[] {
  return userPlan === "lifetime" ? PLANS.filter((plan) => plan.name !== "Pro") : PLANS;
}

export const PLANS: readonly Plan[] = [
  {
    name: "Free",
    price: "$0",
    cadence: "forever free",
    features: ["Up to 20 Problems", "Unlimited Attempts", "Templates and patterns"],
    cta: "Start free",
  },
  {
    name: "Pro",
    price: "$5",
    cadence: "/month",
    features: ["Unlimited Problems", "Everything in Free"],
    cta: "Go Pro",
    recommended: true,
  },
  {
    name: "Lifetime",
    price: "$100",
    cadence: "once",
    features: ["Unlimited Problems", "Pro forever, paid once"],
    cta: "Get Lifetime",
  },
];
