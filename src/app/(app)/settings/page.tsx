import type { Metadata } from "next";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { AvatarCard } from "@/features/settings/avatar-card";
import { GoalCard } from "@/features/settings/goal-card";
import { UsernameCard } from "@/features/settings/username-card";
import { avatarUrl } from "@/lib/auth/avatar";
import { parseGoal } from "@/lib/settings/goal";
import { defaultUsername } from "@/lib/settings/username";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, progress_goal, avatar_type, avatar_updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
  const username = profile?.username ?? defaultUsername(user.email ?? "");
  const uploaded = profile?.avatar_type
    ? `/settings/avatar?v=${encodeURIComponent(profile.avatar_updated_at ?? "")}`
    : undefined;

  return (
    <PageColumn>
      <PageHeader title="Settings" />
      <Card>
        <AvatarCard
          seed={user.id}
          name={username}
          src={uploaded}
          providerSrc={avatarUrl(user.user_metadata)}
        />
      </Card>
      <Card className="mt-4">
        <UsernameCard username={username} />
      </Card>
      <Card className="mt-4">
        <GoalCard goal={parseGoal(profile?.progress_goal) ?? "neetcode150"} />
      </Card>
    </PageColumn>
  );
}
