import { Check } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TestPaymentsNote } from "@/features/billing/test-payments-note";
import { cn } from "@/lib/cn";
import { isStripeTestMode } from "@/lib/stripe/mode";
import { sessionUserId } from "@/lib/supabase/server";
import { LandingContainer } from "./landing-container";
import { PLANS, type Plan, type PlanAction, planAction, planCtaHref } from "./plans";
import { PRICE_FEEDBACK_COOKIE } from "./price-feedback";
import { PriceFeedbackForm } from "./price-feedback-form";
import { sessionPlan } from "./session-plan";

/**
 * Three hairline Plan cards side by side, stacked at phone width; Pro stands out.
 * Below them, the Price feedback form (ADR 0024).
 */
export async function Pricing() {
  const [userId, userPlan] = await Promise.all([sessionUserId(), sessionPlan()]);
  const signedIn = userId !== null;
  // Whoever has sent Price feedback is not asked again.
  const asked = (await cookies()).has(PRICE_FEEDBACK_COOKIE);
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="py-16">
      <LandingContainer className="flex flex-col gap-8">
        <h2 id="pricing-title" className="font-semibold text-20 text-gray-12 tracking-tight">
          Pricing
        </h2>
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <li key={plan.name}>
              <PlanCard
                plan={plan}
                action={planAction(plan.name, userPlan)}
                href={planCtaHref(plan.name, { signedIn })}
              />
            </li>
          ))}
        </ul>
        {isStripeTestMode() ? <TestPaymentsNote /> : null}
        {asked ? null : <PriceFeedbackForm />}
      </LandingContainer>
    </section>
  );
}

export function PlanCard({ plan, action, href }: { plan: Plan; action: PlanAction; href: string }) {
  return (
    <Card
      className={cn(
        "flex h-full flex-col gap-6 p-6",
        (plan.recommended || action === "current") && "border-gray-8",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-14 text-gray-12">{plan.name}</h3>
        {action === "current" ? (
          <span className="rounded-chip border border-gray-12 px-2 font-medium text-12 text-gray-12">
            Current
          </span>
        ) : plan.recommended && action === "cta" ? (
          <span className="rounded-chip border border-gray-7 px-2 font-medium text-12 text-gray-11">
            Recommended
          </span>
        ) : null}
      </div>
      <p className="flex items-baseline gap-2">
        <span className="font-semibold text-32 text-gray-12 tabular-nums tracking-tight">
          {plan.price}
        </span>
        <span className="text-14 text-gray-11">{plan.cadence}</span>
      </p>
      <ul className="flex flex-1 flex-col gap-2">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-center gap-2 text-14 text-gray-11">
            <Check aria-hidden className="size-4 shrink-0 text-gray-10" strokeWidth={1.5} />
            {feature}
          </li>
        ))}
      </ul>
      {action === "cta" ? (
        <Button asChild variant={plan.recommended ? "primary" : "secondary"} className="w-full">
          {href.startsWith("/checkout") ? (
            // A plain link: /checkout opens a Stripe session, so it must never be prefetched.
            <a href={href}>{plan.cta}</a>
          ) : (
            <Link href={href}>{plan.cta}</Link>
          )}
        </Button>
      ) : null}
    </Card>
  );
}
