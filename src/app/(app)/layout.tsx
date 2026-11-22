import type { Metadata } from "next";
import { CommandPaletteProvider } from "@/components/shell/command-palette";
import { DemoAccountButton, DemoBanner, DemoProvider } from "@/components/shell/demo";
import { Nav } from "@/components/shell/nav";
import { TimezoneCookie } from "@/components/shell/timezone-cookie";
import { UserMenu } from "@/components/shell/user-menu";
import { ConfirmProvider } from "@/components/ui/confirm";
import { ToastProvider } from "@/components/ui/toast";
import { avatarUrl } from "@/lib/auth/avatar";
import { DEMO_BANNER_HEIGHT } from "@/lib/demo/config";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, kind } = await requireUser();
  const demo = kind === "demo";
  return (
    <DemoProvider demo={demo}>
      <ToastProvider>
        <ConfirmProvider>
          <CommandPaletteProvider>
            <div
              className="flex min-h-dvh flex-col"
              style={
                demo
                  ? ({ "--demo-banner-h": DEMO_BANNER_HEIGHT } as React.CSSProperties)
                  : undefined
              }
            >
              {demo ? <DemoBanner /> : null}
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-gray-12 focus:px-3 focus:py-2 focus:text-13 focus:text-gray-1"
              >
                Skip to content
              </a>
              <div className="flex flex-1">
                <TimezoneCookie />
                <Nav
                  userMenu={
                    demo ? (
                      <DemoAccountButton />
                    ) : (
                      <UserMenu
                        email={user.email ?? "Signed in"}
                        avatarUrl={avatarUrl(user.user_metadata)}
                      />
                    )
                  }
                />
                <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
                  {children}
                </main>
              </div>
            </div>
          </CommandPaletteProvider>
        </ConfirmProvider>
      </ToastProvider>
    </DemoProvider>
  );
}
