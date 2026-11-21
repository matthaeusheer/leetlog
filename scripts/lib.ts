import { createClient } from "@supabase/supabase-js";
import { parseAllowlist } from "../src/lib/auth/allowlist";
import type { Database } from "../src/lib/database.types";

/**
 * Admin client for scripts. Uses the secret key (bypasses RLS), so every
 * write must set `user_id` explicitly. Never import this from app code.
 */
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (see .env.example).",
    );
  }
  return createClient<Database>(url, key, { auth: { persistSession: false } });
}

export function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index !== -1) return process.argv[index + 1];
  const inline = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return inline?.split("=").slice(1).join("=");
}

/** Target user: `--user <email>`, else LEETLOG_USER_EMAIL, else the first ALLOWED_EMAILS entry. */
export async function resolveUser(supabase: ReturnType<typeof adminClient>) {
  const email =
    argValue("user") ??
    process.env.LEETLOG_USER_EMAIL ??
    parseAllowlist(process.env.ALLOWED_EMAILS)[0];
  if (!email) throw new Error("No target user: pass --user <email> or set LEETLOG_USER_EMAIL.");
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find(
      (candidate) => candidate.email?.toLowerCase() === email.toLowerCase(),
    );
    if (user) return user;
    if (data.users.length < 200) break;
  }
  throw new Error(`User ${email} not found. Sign in to the app once first.`);
}

export function describeTarget() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return /127\.0\.0\.1|localhost/.test(url) ? "local stack" : "hosted project";
}
