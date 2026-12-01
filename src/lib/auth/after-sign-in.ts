import { DEMO_COOKIE } from "@/lib/demo/config";
import { isNewAccount } from "@/lib/telemetry/funnel";
import { track } from "@/lib/telemetry/server";
import { isEmailAllowed, parseAllowlist } from "./allowlist";

/** Seeded accounts sign in with `@leetlog.test` addresses (same rule as `insights.users`). */
export function isSeededEmail(email: string | null | undefined): boolean {
  return Boolean(email?.trim().toLowerCase().endsWith("@leetlog.test"));
}

export type AfterSignIn = { ok: true } | { ok: false; reason: "not_allowed" };

/**
 * What every sign-in route does once Supabase has a session: the allowlist check (signing out
 * on failure), the Sign-up and Login events (not for Seeded accounts), and ending the Demo.
 * `cookies` is where the Demo cookie is deleted: the route's response, or `cookies()`.
 */
export async function afterSignIn({
  supabase,
  user,
  method,
  cookies,
}: {
  supabase: { auth: { signOut: () => Promise<unknown> } };
  user: { email?: string | null; created_at?: string } | null | undefined;
  method: "google" | "email";
  cookies: { delete: (name: string) => unknown };
}): Promise<AfterSignIn> {
  if (!isEmailAllowed(user?.email, parseAllowlist(process.env.ALLOWED_EMAILS))) {
    await supabase.auth.signOut();
    return { ok: false, reason: "not_allowed" };
  }
  if (!isSeededEmail(user?.email)) {
    if (isNewAccount(user?.created_at)) await track("sign_up");
    await track("login", { method });
  }
  // Signing in ends the demo.
  cookies.delete(DEMO_COOKIE);
  return { ok: true };
}
