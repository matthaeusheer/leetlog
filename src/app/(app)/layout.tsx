import type { Metadata } from "next";
import { CommandPaletteProvider } from "@/components/shell/command-palette";
import { Nav } from "@/components/shell/nav";
import { TimezoneCookie } from "@/components/shell/timezone-cookie";
import { UserMenu } from "@/components/shell/user-menu";
import { ConfirmProvider } from "@/components/ui/confirm";
import { ToastProvider } from "@/components/ui/toast";
import { avatarUrl } from "@/lib/auth/avatar";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <ToastProvider>
      <ConfirmProvider>
        <CommandPaletteProvider>
          <div className="flex min-h-dvh">
            <TimezoneCookie />
            <Nav
              userMenu={
                <UserMenu
                  email={user.email ?? "Signed in"}
                  avatarUrl={avatarUrl(user.user_metadata)}
                />
              }
            />
            <main className="min-w-0 flex-1">{children}</main>
          </div>
        </CommandPaletteProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
