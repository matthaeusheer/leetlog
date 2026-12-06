import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll } from "vitest";
import type { Database } from "@/lib/database.types";
import { DEV_PASSWORD } from "@/lib/dev-personas";

// Database tests: run against the local Supabase stack via `pnpm test:db`,
// which exports these variables from `supabase status`.
const url = process.env.SUPABASE_TEST_URL;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;
if (!url || !publishableKey || !secretKey) {
  throw new Error("Missing SUPABASE_TEST_* env. Run these tests with `pnpm test:db`.");
}

export const admin = createClient<Database>(url, secretKey, { auth: { persistSession: false } });
/** Signed out: what any visitor's browser can do with the publishable key. */
export const anon = createClient<Database>(url, publishableKey, {
  auth: { persistSession: false },
});
export const password = "test-password-123";
const createdUserIds: string[] = [];

export type TestUser = { id: string; email: string; client: SupabaseClient<Database> };

/** Create a throwaway user through the admin API and sign in as them. */
export async function createUser(): Promise<TestUser> {
  const email = `db-test-${randomUUID()}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  createdUserIds.push(data.user.id);
  const client = createClient<Database>(url as string, publishableKey as string, {
    auth: { persistSession: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, client };
}

afterAll(async () => {
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
});

/** Sign in as a seeded dev persona (see supabase/seed.sql) with the real client. */
export async function signInAs(email: string): Promise<SupabaseClient<Database>> {
  const client = createClient<Database>(url as string, publishableKey as string, {
    auth: { persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password: DEV_PASSWORD });
  if (error) throw error;
  return client;
}
