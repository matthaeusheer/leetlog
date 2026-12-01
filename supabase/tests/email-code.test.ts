import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";
import { admin } from "./helpers";
import { latestEmailCode } from "./mailpit";

// Seam: Email code against the real auth stack (Auth + Mailpit), as the server actions use it.
const url = process.env.SUPABASE_TEST_URL as string;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY as string;
const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

const userIds: string[] = [];
afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

const freshEmail = () => `email-code-${randomUUID()}@example.test`;

/** Requests a code, reads it from Mailpit and signs in with it, as a visitor would. */
async function signInByCode(email: string) {
  const client = createClient<Database>(url, publishableKey, { auth: { persistSession: false } });
  const since = new Date();
  const sent = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  expect(sent.error).toBeNull();
  const token = await latestEmailCode(email, { since });
  const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
  expect(error).toBeNull();
  if (!data.user) throw new Error("no user after verifyOtp");
  userIds.push(data.user.id);
  return { client, user: data.user };
}

describe("Email code", () => {
  it("a first code creates the account with the same first-run data as any sign-up", async () => {
    const email = freshEmail();
    const { client, user } = await signInByCode(email);
    expect(user.email).toBe(email);

    const { data: profile } = await client.from("profiles").select("user_id").single();
    expect(profile).toEqual({ user_id: user.id });
    const counts: Record<string, number | null> = {};
    for (const table of ["topics", "templates", "patterns"] as const) {
      const { count } = await client.from(table).select("*", { count: "exact", head: true });
      counts[table] = count;
    }
    expect(counts).toEqual({ topics: 19, templates: 1, patterns: 1 });
  });

  it("an address that signed up with Google signs in to the same account", async () => {
    const email = freshEmail();
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("createUser failed");
    userIds.push(data.user.id);
    // Make its only identity a Google one, as after "Continue with Google".
    const db = new Client({ connectionString: dbUrl });
    await db.connect();
    try {
      const sub = `google-${randomUUID()}`;
      await db.query(
        `update auth.identities
            set provider = 'google', provider_id = $2,
                identity_data = identity_data || jsonb_build_object('sub', $2::text)
          where user_id = $1`,
        [data.user.id, sub],
      );
    } finally {
      await db.end();
    }

    const { user } = await signInByCode(email);
    expect(user.id).toBe(data.user.id);
  });
});
