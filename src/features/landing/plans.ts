/** One Plan as the pricing section shows it. Prices are USD. */
export type Plan = {
  name: "Free" | "Pro" | "Lifetime";
  price: string;
  cadence: string;
  features: readonly string[];
  cta: string;
  recommended?: boolean;
};

/** Every call to action opens sign-up until checkout exists. */
export const PLAN_CTA_HREF = "/login?mode=signup";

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
