import type { Metadata } from "next";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { AvatarCard } from "@/features/settings/avatar-card";
import { BrowserExtensionCard } from "@/features/settings/browser-extension";
import { DisplayNameCard } from "@/features/settings/display-name-card";
import { GoalCard } from "@/features/settings/goal-card";
import { InstallAppCard } from "@/features/settings/install-app";
import { ThemeCard } from "@/features/settings/theme-card";
import { avatarUrl } from "@/lib/auth/avatar";
import { defaultDisplayName } from "@/lib/settings/display-name";
import { parseGoal } from "@/lib/settings/goal";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user, kind } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, progress_goal, avatar_type, avatar_updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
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
      {/* The Extension needs a real sign-in; the Demo has none. */}
      {kind === "demo" ? null : <BrowserExtensionCard className="mt-4" />}
    </PageColumn>
  );
}
