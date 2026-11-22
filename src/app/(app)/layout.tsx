import { CommandPaletteProvider } from "@/components/shell/command-palette";
import { Nav } from "@/components/shell/nav";
import { TimezoneCookie } from "@/components/shell/timezone-cookie";
import { UserMenu } from "@/components/shell/user-menu";
import { ConfirmProvider } from "@/components/ui/confirm";
import { ToastProvider } from "@/components/ui/toast";
import { avatarUrl } from "@/lib/auth/avatar";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <ToastProvider>
      <ConfirmProvider>
        <CommandPaletteProvider>
          <div className="flex min-h-dvh">
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-gray-12 focus:px-3 focus:py-2 focus:text-13 focus:text-gray-1"
            >
              Skip to content
            </a>
            <TimezoneCookie />
            <Nav
              userMenu={
                <UserMenu
                  email={user.email ?? "Signed in"}
                  avatarUrl={avatarUrl(user.user_metadata)}
                />
              }
            />
            <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
              {children}
            </main>
          </div>
        </CommandPaletteProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
