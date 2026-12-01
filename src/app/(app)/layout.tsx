import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DemoAccountButton, DemoBanner, DemoProvider } from "@/components/shell/demo";
import { Nav } from "@/components/shell/nav";
import { NavDrawerProvider } from "@/components/shell/nav-drawer";
import { RAIL_COOKIE, railCollapsed } from "@/components/shell/rail";
import { SpotlightProvider } from "@/components/shell/spotlight";
import { TimezoneCookie } from "@/components/shell/timezone-cookie";
import { UserMenu } from "@/components/shell/user-menu";
import { ConfirmProvider } from "@/components/ui/confirm";
import { ToastProvider } from "@/components/ui/toast";
import { avatarUrl } from "@/lib/auth/avatar";
import { DEMO_BANNER_HEIGHT } from "@/lib/demo/config";
import { defaultDisplayName } from "@/lib/settings/display-name";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, kind, supabase } = await requireUser();
  const demo = kind === "demo";
  const collapsed = railCollapsed((await cookies()).get(RAIL_COOKIE)?.value);
  // Never the picture itself: only whether there is one, and its cache key.
  const { data: profile } = demo
    ? { data: null }
    : await supabase
        .from("profiles")
        .select("username, avatar_type, avatar_updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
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
            className="flex min-h-screen-safe flex-col"
            style={
              demo ? ({ "--demo-banner-h": DEMO_BANNER_HEIGHT } as React.CSSProperties) : undefined
            }
          >
            {demo ? <DemoBanner /> : null}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-gray-12 focus:px-3 focus:py-2 focus:text-13 focus:text-gray-1"
            >
              Skip to content
            </a>
            <SpotlightProvider>
              <NavDrawerProvider>
                <div className="flex flex-1">
                  <TimezoneCookie />
                  <Nav
                    userMenu={account(false)}
                    drawerUserMenu={account(true)}
                    collapsed={collapsed}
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
