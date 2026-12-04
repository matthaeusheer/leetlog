import type { Metadata } from "next";
import { headers } from "next/headers";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter } from "@/components/ui/card";
import { DeleteAccountDialog } from "@/features/account/delete-account-dialog";
import { PersonaSwitcher } from "@/features/account/persona-switcher";
import { ConnectedAgents } from "@/features/agents/connected-agents";
import { loadConnectedAgents } from "@/features/agents/queries";
import { BillingButtons } from "@/features/billing/billing-buttons";
import { isPersonaAdmin } from "@/lib/auth/persona-env";
import { billingView } from "@/lib/billing/policy";
import { DEV_PERSONAS } from "@/lib/dev-personas";
import { MCP_PATH, publicOrigin } from "@/lib/mcp/oauth";
import { oauthServerEnabled } from "@/lib/mcp/supabase-auth";
import { isStripeTestMode } from "@/lib/stripe/mode";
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
  const [agents, agentsOffered] = await Promise.all([
    loadConnectedAgents(supabase),
    oauthServerEnabled(),
  ]);
  const mcpUrl = `${publicOrigin("https://leetlog.dev", await headers())}${MCP_PATH}`;
  const view = billingView(profile ?? { plan: "free", stripe_customer_id: null });
  const isAdmin = isPersonaAdmin(user.email);
  const notice = checkout ? CHECKOUT_MESSAGES[checkout] : undefined;
  const periodEnd =
    profile?.plan === "pro" && profile.current_period_end
      ? new Date(profile.current_period_end).toLocaleDateString("en-US", {
          dateStyle: "medium",
          timeZone: "UTC",
        })
      : null;

  return (
    <PageColumn>
      <PageHeader title="Account" />
      {notice ? <p className="mb-4 text-13 text-gray-11">{notice}</p> : null}
      <Card>
        <CardBody
          title="Billing"
          description={
            <>
              Current plan: <span className="font-medium text-gray-12">{view.label}</span>
              {periodEnd ? ` · current period ends ${periodEnd}` : null}
            </>
          }
        />
        <CardFooter className="justify-start">
          <BillingButtons
            canBuyPro={view.canBuyPro}
            canBuyLifetime={view.canBuyLifetime}
            showPortal={view.showPortal}
            lifetimeNotice={view.lifetimeNotice}
            testPayments={isStripeTestMode()}
          />
        </CardFooter>
      </Card>
      <Card className="mt-4">
        <CardBody
          title="Your data"
          description="Download everything you have logged. The JSON holds all your Problems, Attempts, templates, patterns and links; the CSV is your Attempts as a spreadsheet."
        />
        <CardFooter className="justify-start">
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
        </CardFooter>
      </Card>
      {agentsOffered || agents.length ? (
        <Card className="mt-4">
          <CardBody
            title="Connected agents"
            description={
              <>
                Let Claude or another agent read and change your log: add{" "}
                <code className="font-mono text-13 text-gray-12">{mcpUrl}</code> as an MCP server.
              </>
            }
          >
            <ConnectedAgents agents={agents} />
          </CardBody>
        </Card>
      ) : null}
      {isAdmin ? (
        <Card className="mt-4">
          <CardBody title="View as persona">
            <PersonaSwitcher
              personas={DEV_PERSONAS.map(({ name, email, plan }) => ({ name, email, plan }))}
            />
          </CardBody>
        </Card>
      ) : null}
      <Card className="mt-4">
        <CardBody
          title="Danger zone"
          description="Delete your account and everything in it. This cannot be undone."
        />
        <CardFooter className="justify-start">
          <DeleteAccountDialog email={user.email ?? ""} />
        </CardFooter>
      </Card>
    </PageColumn>
  );
}
