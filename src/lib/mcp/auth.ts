import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isEmailAllowed, parseAllowlist } from "@/lib/auth/allowlist";
import type { Database } from "@/lib/database.types";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import type { ServerClient } from "@/lib/supabase/server";
import type { McpContext } from "./tools/context";

/** The Bearer token of a request, or null. */
export function bearerToken(headers: Headers): string | null {
  const match = /^Bearer\s+([A-Za-z0-9._~+/-]+=*)$/i.exec(headers.get("authorization") ?? "");
  return match?.[1] ?? null;
}

/**
 * Who an Agent's request acts for: the token's user, asked of Auth on every request so a revoked
 * Connection stops at once (ADR 0018). Only tokens issued to an OAuth client count. Every query then carries the token, so RLS scopes it to
 * that user exactly as in the app. Null for no, a bad or an expired token, an address off the
 * allowlist, and the Demo user.
 */
/** The `client_id` claim: present only on tokens issued to an OAuth client (a Connection). */
export function tokenClientId(token: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString());
    return typeof payload.client_id === "string" && payload.client_id ? payload.client_id : null;
  } catch {
    return null;
  }
}

export async function authenticate(headers: Headers): Promise<McpContext | null> {
  const token = bearerToken(headers);
  // Only a Connection's token: a browser session's would act unseen by Connected agents. The
  // claim is trusted once Auth has verified the token below.
  if (!token || !tokenClientId(token)) return null;
  const supabase = createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return null;
  if (!isEmailAllowed(user.email, parseAllowlist(process.env.ALLOWED_EMAILS))) return null;
  const demo = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
  if (demo && user.email?.toLowerCase() === demo) return null;
  // The plain supabase-js client is the same query API as the cookie one (as for the demo).
  return { supabase: supabase as unknown as ServerClient, userId: user.id };
}
