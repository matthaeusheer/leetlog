import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/server";
import { LandingContainer } from "./landing-container";
import { type Plan, planCtaHref, visiblePlans } from "./plans";

/** Three hairline Plan cards side by side, stacked at phone width; Pro stands out. */
export async function Pricing() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // A user may read their own profile (RLS): one cheap query, only when signed in.
  const { data: profile } = user
    ? await supabase.from("profiles").select("plan").eq("user_id", user.id).maybeSingle()
    : { data: null };
  const signedIn = Boolean(user);
  const plans = visiblePlans(profile?.plan ?? null);
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="py-16">
      <LandingContainer className="flex flex-col gap-8">
        <h2 id="pricing-title" className="font-semibold text-20 text-gray-12 tracking-tight">
          Pricing
        </h2>
        <ul
          className={cn(
            "grid grid-cols-1 gap-4",
            // Two cards (Pro hidden for Lifetime) fill the row instead of leaving an empty slot.
            plans.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3",
          )}
        >
          {plans.map((plan) => (
            <li key={plan.name}>
              <PlanCard plan={plan} href={planCtaHref(plan.name, { signedIn })} />
            </li>
          ))}
        </ul>
      </LandingContainer>
    </section>
  );
}

function PlanCard({ plan, href }: { plan: Plan; href: string }) {
  return (
    <Card className={cn("flex h-full flex-col gap-6 p-6", plan.recommended && "border-gray-8")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-14 text-gray-12">{plan.name}</h3>
        {plan.recommended && (
          <span className="rounded-chip border border-gray-7 px-2 font-medium text-12 text-gray-11">
            Recommended
          </span>
        )}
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
      <Button asChild variant={plan.recommended ? "primary" : "secondary"} className="w-full">
        <Link href={href}>{plan.cta}</Link>
      </Button>
    </Card>
  );
}
