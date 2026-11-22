import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import { withTokenRetry } from "./retry-fetch";
import { createTokenCache, DemoUnavailableError, msUntilUsable } from "./token-cache";

/** Cookie-less client: nothing it does can set a session in the visitor's browser. */
function plainClient(fetchWith?: typeof fetch) {
  return createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: fetchWith ? { fetch: fetchWith } : undefined,
  });
}

const sessions = createTokenCache<User>({
  async signIn() {
    const email = process.env.DEMO_USER_EMAIL;
    const password = process.env.DEMO_USER_PASSWORD;
    if (!email || !password) throw new Error("DEMO_USER_EMAIL / DEMO_USER_PASSWORD are not set");
    const { data, error } = await plainClient().auth.signInWithPassword({ email, password });
    if (error || !data.session) throw error ?? new Error("demo sign-in returned no session");
    // A token used within a moment of its issue can be rejected as "issued at future".
    const wait = msUntilUsable(data.session.access_token, Date.now());
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    return {
      accessToken: data.session.access_token,
      expiresAt: (data.session.expires_at ?? 0) * 1000,
      user: data.user,
    };
  },
});

/**
 * Server-only client signed in as the seeded demo user. The token lives in
 * server memory and is never sent to the browser. Throws `DemoUnavailableError`
 * when signing in fails twice.
 */
export async function getDemoClient(): Promise<{
  supabase: SupabaseClient<Database>;
  user: User;
}> {
  const session = await sessions.get();
  // A rejected token (401) drops the cache and retries once with a fresh sign-in.
  const authedFetch = withTokenRetry(
    async () => (await sessions.get()).accessToken,
    (rejected) => sessions.invalidate(rejected),
  );
  return { supabase: plainClient(authedFetch), user: session.user };
}

/** Forget the cached sign-in, e.g. after the database rejected its token. */
export function dropDemoSession() {
  sessions.invalidate();
}

export { DemoUnavailableError };
