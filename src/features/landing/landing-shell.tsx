import type * as React from "react";
import { isDemoEnabled } from "@/lib/demo/config";
import { createClient } from "@/lib/supabase/server";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

/**
 * The frame of every public marketing page (/home, /privacy, /terms): nav,
 * content, footer.
 *
 * Always dark, whatever the app theme toggle has put on <html>:
 * `data-surface="marketing"` makes tokens.css apply the dark token values to
 * the whole document while this is mounted, and the `dark` class turns on the
 * `dark:` variant for the subtree.
 */
export async function LandingShell({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div
      data-surface="marketing"
      className="dark flex min-h-dvh flex-col overflow-x-clip bg-gray-1 text-gray-12"
    >
      <LandingNav signedIn={Boolean(user)} demo={isDemoEnabled()} />
      <main className="flex-1">{children}</main>
      <LandingFooter />
    </div>
  );
}
