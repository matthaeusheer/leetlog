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

/**
 * What a Plan card offers the viewer. Every card is always shown so people can see what exists.
 * `current`: the viewer's own Plan (badge, no button). `cta`: a button. `none`: informational only
 * (a Plan the viewer has already moved past, or Pro for a Lifetime user). `userPlan` is null for visitors.
 */
export type PlanAction = "cta" | "current" | "none";

export function planAction(name: Plan["name"], userPlan: string | null): PlanAction {
  if (userPlan === null) return "cta";
  if (name.toLowerCase() === userPlan) return "current";
  if (name === "Free") return "none";
  if (name === "Pro" && userPlan === "lifetime") return "none";
  return "cta";
}

export const PLANS: readonly Plan[] = [
  {
    name: "Free",
    price: "$0",
    cadence: "forever free",
    features: ["Up to 20 problems", "Unlimited attempts", "Templates and patterns"],
    cta: "Start free",
  },
  {
    name: "Pro",
    price: "$5",
    cadence: "/month",
    features: ["Unlimited problems", "Everything in Free"],
    cta: "Go Pro",
    recommended: true,
  },
  {
    name: "Lifetime",
    price: "$100",
    cadence: "once",
    features: ["Unlimited problems", "Pro forever, paid once"],
    cta: "Get Lifetime",
  },
];
