import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ActivityHeartbeat } from "@/components/shell/activity-heartbeat";
import { DemoAccountButton, DemoBanner, DemoProvider } from "@/components/shell/demo";
import { Nav } from "@/components/shell/nav";
import { NavDrawerProvider } from "@/components/shell/nav-drawer";
import { RAIL_COOKIE, railCollapsed } from "@/components/shell/rail";
import { SpotlightProvider } from "@/components/shell/spotlight";
import { TimezoneCookie } from "@/components/shell/timezone-cookie";
import { UserMenu } from "@/components/shell/user-menu";
import { ConfirmProvider } from "@/components/ui/confirm";
import { ToastProvider } from "@/components/ui/toast";
import { feedbackConfig } from "@/features/feedback/server";
import { avatarUrl } from "@/lib/auth/avatar";
import { cn } from "@/lib/cn";
import { defaultDisplayName } from "@/lib/settings/display-name";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, kind, supabase } = await requireUser();
  const demo = kind === "demo";
  const collapsed = railCollapsed((await cookies()).get(RAIL_COOKIE)?.value);
  // Never the picture itself: only whether there is one, and its cache key.
  const [{ data: profile }, { data: assessmentUser }] = demo
    ? [{ data: null }, { data: false }]
    : await Promise.all([
        supabase
          .from("profiles")
          .select("username, avatar_type, avatar_updated_at")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase.rpc("is_assessment_user"),
      ]);
  const uploadedAvatar = profile?.avatar_type
    ? `/settings/avatar?v=${encodeURIComponent(profile.avatar_updated_at ?? "")}`
    : undefined;
  const account = (labelled: boolean) =>
    demo ? (
      <DemoAccountButton labelled={labelled} />
    ) : (
      <UserMenu
        userId={user.id}
        displayName={profile?.username ?? defaultDisplayName(user.email ?? "")}
        email={user.email ?? "Signed in"}
        avatarUrl={uploadedAvatar ?? avatarUrl(user.user_metadata)}
        labelled={labelled}
      />
    );
  return (
    <DemoProvider demo={demo}>
      <ToastProvider>
        <ConfirmProvider>
          <div
            data-surface="app"
            className={cn("flex min-h-screen-safe flex-col", demo && "demo-shell")}
          >
            {demo ? <DemoBanner /> : null}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-inverse focus:px-3 focus:py-2 focus:text-13 focus:text-fg-inverse"
            >
              Skip to content
            </a>
            <SpotlightProvider>
              <NavDrawerProvider>
                <div className="flex flex-1">
                  <TimezoneCookie />
                  {demo ? null : <ActivityHeartbeat />}
                  <Nav
                    userMenu={account(false)}
                    drawerUserMenu={account(true)}
                    collapsed={collapsed}
                    feedback={!demo && feedbackConfig() !== null}
                    assessmentUser={assessmentUser === true}
                  />
                  <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
                    {children}
                  </main>
                </div>
              </NavDrawerProvider>
            </SpotlightProvider>
          </div>
        </ConfirmProvider>
      </ToastProvider>
    </DemoProvider>
  );
}
