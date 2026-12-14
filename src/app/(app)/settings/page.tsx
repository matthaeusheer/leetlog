import type { Metadata } from "next";
import { headers } from "next/headers";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { ImportCard } from "@/features/import/import-card";
import { AvatarCard } from "@/features/settings/avatar-card";
import { BrowserExtensionCard } from "@/features/settings/browser-extension";
import { ConnectAgentCard } from "@/features/settings/connect-agent";
import { DisplayNameCard } from "@/features/settings/display-name-card";
import { GoalCard } from "@/features/settings/goal-card";
import { InstallAppCard } from "@/features/settings/install-app";
import { OpenSetupCard } from "@/features/settings/open-setup-card";
import { ThemeCard } from "@/features/settings/theme-card";
import { readLastImports } from "@/lib/annotations";
import { avatarUrl } from "@/lib/auth/avatar";
import { MCP_PATH, publicOrigin } from "@/lib/mcp/oauth";
import { oauthServerEnabled } from "@/lib/mcp/supabase-auth";
import { defaultDisplayName } from "@/lib/settings/display-name";
import { parseGoal } from "@/lib/settings/goal";
import { requireUser } from "@/lib/supabase/server";
import { viewerTimeZone } from "@/lib/timezone";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user, kind } = await requireUser();
  const [{ data: profile }, agentsOffered] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, progress_goal, avatar_type, avatar_updated_at, last_imports")
      .eq("user_id", user.id)
      .maybeSingle(),
    // Only where Agents can connect (ADR 0018); never in the Demo, which cannot.
    kind === "demo" ? false : oauthServerEnabled(),
  ]);
  const timeZone = await viewerTimeZone();
  const lastImported = Object.fromEntries(
    Object.entries(readLastImports(profile?.last_imports)).map(([site, at]) => [
      site,
      new Date(at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone,
      }),
    ]),
  );
  const mcpUrl = `${publicOrigin("https://leetlog.dev", await headers())}${MCP_PATH}`;
  const displayName = profile?.username ?? defaultDisplayName(user.email ?? "");
  const uploaded = profile?.avatar_type
    ? `/settings/avatar?v=${encodeURIComponent(profile.avatar_updated_at ?? "")}`
    : undefined;

  return (
    <PageColumn>
      <PageHeader title="Settings" />
      <Card>
        <AvatarCard
          seed={user.id}
          name={displayName}
          src={uploaded}
          providerSrc={avatarUrl(user.user_metadata)}
        />
      </Card>
      <Card className="mt-4">
        <DisplayNameCard displayName={displayName} />
      </Card>
      <Card className="mt-4">
        <GoalCard
          goal={parseGoal(profile?.progress_goal) ?? "neetcode150"}
          readOnly={kind === "demo"}
        />
      </Card>
      <Card className="mt-4">
        <ThemeCard />
      </Card>
      <InstallAppCard className="mt-4" />
      {agentsOffered ? <ConnectAgentCard url={mcpUrl} className="mt-4" /> : null}
      {/* The Extension needs a real sign-in; the Demo has none. */}
      {kind === "demo" ? null : <BrowserExtensionCard className="mt-4" />}
      {kind === "demo" ? null : <ImportCard lastImported={lastImported} className="mt-4" />}
      <OpenSetupCard />
    </PageColumn>
  );
}
