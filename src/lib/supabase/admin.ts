import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { supabaseUrl } from "./env";

/**
 * Service-role client: bypasses RLS. Server-only (the webhook). Never import
 * it from a component or action that acts for a user.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set (see .env.example)");
  return createClient<Database>(supabaseUrl(), key, { auth: { persistSession: false } });
}
