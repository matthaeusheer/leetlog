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
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-gray-12 focus:px-3 focus:py-2 focus:text-13 focus:text-gray-1"
      >
        Skip to content
      </a>
      <LandingNav signedIn={Boolean(user)} demo={isDemoEnabled()} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <LandingFooter />
    </div>
  );
}
