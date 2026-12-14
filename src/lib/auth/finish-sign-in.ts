import type { User } from "@supabase/supabase-js";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import type { ServerClient } from "@/lib/supabase/server";
import { isNewAccount } from "@/lib/telemetry/funnel";
import { track } from "@/lib/telemetry/server";

/**
 * What every Google sign-in does once Supabase has a session, whichever flow made it
 * (`/auth/callback` redirect or `/auth/google` ID token): the allowlist, then telemetry.
 * False: the email is not allowed and the session is already gone.
 * The caller then ends the demo (`DEMO_COOKIE`) on its response.
 */
export async function finishGoogleSignIn(
  supabase: ServerClient,
  user: User | null | undefined,
): Promise<boolean> {
  if (!isEmailAllowed(user?.email, parseAllowlist(process.env.ALLOWED_EMAILS))) {
    await supabase.auth.signOut();
    return false;
  }
  if (isNewAccount(user?.created_at)) await track("sign_up");
  await track("login", { method: "google" });
  return true;
}
