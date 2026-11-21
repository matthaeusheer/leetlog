import type * as React from "react";
import { createClient } from "@/lib/supabase/server";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

/**
 * The frame of every public marketing page (/home, /privacy, /terms): nav,
 * content, footer.
 *
 * Always dark: the `dark` class on this root switches the token variables
 * (and the `dark:` variant) to their dark values for the whole subtree,
 * whatever the app theme toggle has put on <html>.
 */
export async function LandingShell({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="dark flex min-h-dvh flex-col overflow-x-clip bg-gray-1 text-gray-12">
      <LandingNav signedIn={Boolean(user)} />
      <main className="flex-1">{children}</main>
      <LandingFooter />
    </div>
  );
}
