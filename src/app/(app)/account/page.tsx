import type { Metadata } from "next";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DeleteAccountDialog } from "@/features/account/delete-account-dialog";
import { BillingButtons } from "@/features/billing/billing-buttons";
import { billingView } from "@/lib/billing/policy";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Account" };

const CHECKOUT_MESSAGES: Record<string, string> = {
  success: "Thanks! Your Plan updates as soon as Stripe confirms the payment. Refresh in a moment.",
  cancelled: "Checkout cancelled. Nothing was charged.",
  error: "Checkout is unavailable right now. Try again later.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { checkout } = await searchParams;
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan, stripe_customer_id, current_period_end")
    .eq("user_id", user.id)
    .maybeSingle();
  const view = billingView(profile ?? { plan: "free", stripe_customer_id: null });
  const notice = checkout ? CHECKOUT_MESSAGES[checkout] : undefined;

  return (
    <PageColumn>
      <PageHeader title="Account" />
      {notice ? <p className="mb-4 text-13 text-gray-11">{notice}</p> : null}
      <Card>
        <CardHeader title="Billing" />
        <div className="flex flex-col gap-4 border-gray-6 border-t p-4">
          <p className="text-14 text-gray-12">
            Current Plan: <span className="font-medium">{view.label}</span>
            {profile?.plan === "pro" && profile.current_period_end ? (
              <span className="text-gray-11">
                {" "}
                · current period ends{" "}
                {new Date(profile.current_period_end).toLocaleDateString("en-US", {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </span>
            ) : null}
          </p>
          <BillingButtons
            canBuyPro={view.canBuyPro}
            canBuyLifetime={view.canBuyLifetime}
            showPortal={view.showPortal}
            lifetimeNotice={view.lifetimeNotice}
          />
        </div>
      </Card>
      <Card className="mt-4">
        <CardHeader title="Your data" />
        <div className="flex flex-col items-start gap-3 border-gray-6 border-t p-4">
          <p className="text-13 text-gray-11">
            Download everything you have logged. The JSON holds all your Problems, Attempts,
            templates, patterns and links; the CSV is your Attempts as a spreadsheet.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href="/account/export" download>
                Download everything (JSON)
              </a>
            </Button>
            <Button asChild>
              <a href="/account/export?format=csv" download>
                Download Attempts (CSV)
              </a>
            </Button>
          </div>
        </div>
      </Card>
      <Card className="mt-4">
        <CardHeader title="Danger zone" />
        <div className="flex flex-col items-start gap-3 border-gray-6 border-t p-4">
          <p className="text-13 text-gray-11">
            Delete your account and everything in it. This cannot be undone.
          </p>
          <DeleteAccountDialog email={user.email ?? ""} />
        </div>
      </Card>
    </PageColumn>
  );
}
