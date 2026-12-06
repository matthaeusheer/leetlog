import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

// public.feedback (migration 20270104000000_feedback.sql): one row per issue filed
// from the Feedback button, written with the secret key. At most 5 per user per
// rolling 24 hours (ADR 0022).

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

async function asPostgres(text: string, values: unknown[] = []) {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

const record = (userId: string, issue: number) =>
  admin.from("feedback").insert({ user_id: userId, issue_number: issue });
const allowed = async (userId: string) => {
  const { data, error } = await admin.rpc("feedback_allowed", { p_user: userId });
  if (error) throw error;
  return data;
};

describe("feedback", () => {
  it("allows 5 per user in 24 hours and refuses the 6th", async () => {
    const user = await createUser();
    for (let i = 1; i <= 5; i++) {
      expect(await allowed(user.id)).toBe(true);
      expect((await record(user.id, i)).error).toBeNull();
    }
    expect(await allowed(user.id)).toBe(false);
    const sixth = await record(user.id, 6);
    expect(sixth.error?.message).toBe("feedback_limit");
  });

  it("counts each user on their own", async () => {
    const a = await createUser();
    const b = await createUser();
    for (let i = 1; i <= 5; i++) await record(a.id, i);
    expect(await allowed(b.id)).toBe(true);
    expect((await record(b.id, 1)).error).toBeNull();
  });

  it("counts a rolling 24 hours: older rows free a slot", async () => {
    const user = await createUser();
    for (let i = 1; i <= 5; i++) await record(user.id, i);
    await asPostgres(
      "update public.feedback set created_at = now() - interval '25 hours' where user_id = $1 and issue_number = 1",
      [user.id],
    );
    expect(await allowed(user.id)).toBe(true);
    expect((await record(user.id, 6)).error).toBeNull();
  });

  it("cannot be passed by inserts at once", async () => {
    const user = await createUser();
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => record(user.id, i + 1)));
    expect(results.filter((r) => r.error === null)).toHaveLength(5);
  });

  it("is invisible to users, even their own rows", async () => {
    const user = await createUser();
    await record(user.id, 1);
    const read = await user.client.from("feedback").select("id");
    expect(read.data ?? []).toEqual([]);
    const write = await user.client.from("feedback").insert({ user_id: user.id, issue_number: 2 });
    expect(write.error).not.toBeNull();
    const rpc = await user.client.rpc("feedback_allowed", { p_user: user.id });
    expect(rpc.error).not.toBeNull();
  });

  it("is deleted with the account", async () => {
    const user = await createUser();
    await record(user.id, 1);
    expect((await admin.auth.admin.deleteUser(user.id)).error).toBeNull();
    expect(await asPostgres("select 1 from public.feedback where user_id = $1", [user.id])).toEqual(
      [],
    );
  });
});
