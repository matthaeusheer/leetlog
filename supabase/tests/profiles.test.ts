import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";

// Database tests: run against the local Supabase stack via `pnpm test:db`,
// which exports these variables from `supabase status`.
const url = process.env.SUPABASE_TEST_URL;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY;
if (!url || !publishableKey || !secretKey) {
  throw new Error("Missing SUPABASE_TEST_* env. Run these tests with `pnpm test:db`.");
}

const admin = createClient<Database>(url, secretKey, { auth: { persistSession: false } });
const password = "test-password-123";
const createdUserIds: string[] = [];

type TestUser = { id: string; email: string; client: SupabaseClient<Database> };

/** Create a throwaway user through the admin API and sign in as them. */
async function createUser(): Promise<TestUser> {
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

describe("profiles", () => {
  it("gives a fresh sign-up a Free profile with no Stripe ids", async () => {
    const user = await createUser();
    const { data, error } = await user.client.from("profiles").select("*").single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      user_id: user.id,
      plan: "free",
      stripe_customer_id: null,
      stripe_subscription_id: null,
      current_period_end: null,
    });
  });

  it("lets a user read their own profile and no one else's", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const { data: own } = await alice.client.from("profiles").select("user_id");
    expect(own).toEqual([{ user_id: alice.id }]);
    const { data: other } = await alice.client.from("profiles").select("*").eq("user_id", bob.id);
    expect(other).toEqual([]);
  });

  it("never lets a user write their own Plan or Stripe ids", async () => {
    const user = await createUser();
    await user.client.from("profiles").update({ plan: "lifetime" }).eq("user_id", user.id);
    await user.client
      .from("profiles")
      .update({ stripe_customer_id: "cus_x", stripe_subscription_id: "sub_x" })
      .eq("user_id", user.id);
    await user.client.from("profiles").delete().eq("user_id", user.id);
    const insert = await user.client.from("profiles").insert({ user_id: user.id });
    expect(insert.error).not.toBeNull();

    const { data } = await admin.from("profiles").select("*").eq("user_id", user.id).single();
    expect(data).toMatchObject({
      plan: "free",
      stripe_customer_id: null,
      stripe_subscription_id: null,
    });
  });

  it("lets only the service role change a Plan", async () => {
    const user = await createUser();
    const { error } = await admin.from("profiles").update({ plan: "pro" }).eq("user_id", user.id);
    expect(error).toBeNull();
    const { data } = await user.client.from("profiles").select("plan").single();
    expect(data?.plan).toBe("pro");
  });

  it("removes the profile when the account is deleted", async () => {
    const user = await createUser();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    expect(error).toBeNull();
    const { data } = await admin.from("profiles").select("user_id").eq("user_id", user.id);
    expect(data).toEqual([]);
  });
});
