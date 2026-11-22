import { readFileSync } from "node:fs";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

const DEFAULT_TOPICS = 19;
const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

// The migration's backfill block, re-run against the stack (it is idempotent).
const sql = readFileSync("supabase/migrations/20261211000000_dashboard_topics_goal.sql", "utf8");
const backfill = sql.slice(
  sql.indexOf("do $$"),
  sql.indexOf("create or replace function public.dashboard_stats"),
);

async function runBackfill() {
  const db = new Client({ connectionString: dbUrl });
  await db.connect();
  try {
    await db.query(backfill);
  } finally {
    await db.end();
  }
}

describe("default topics", () => {
  it("every new user, whatever the sign-up path, has the 19 NeetCode topics", async () => {
    const { client } = await createUser();
    const { data } = await client.from("topics").select("name, position").order("position");
    expect(data).toHaveLength(DEFAULT_TOPICS);
    expect(data?.[0]?.name).toBe("Arrays & Hashing");
  });

  it("dashboard_stats lists every topic, even with no problems", async () => {
    const { client } = await createUser();
    const { data } = await client.rpc("dashboard_stats");
    expect((data as { topics: unknown[] }).topics).toHaveLength(DEFAULT_TOPICS);
  });
});

describe("topic backfill", () => {
  it("restores the missing defaults for a user with only default-named topics", async () => {
    const { client, id } = await createUser();
    await admin.from("topics").delete().eq("user_id", id).neq("name", "Stack");
    await runBackfill();
    const { data } = await client.from("topics").select("name");
    expect(data).toHaveLength(DEFAULT_TOPICS);
  });

  it("gives a user with no topics all 19", async () => {
    const { client, id } = await createUser();
    await admin.from("topics").delete().eq("user_id", id);
    await runBackfill();
    const { count } = await client.from("topics").select("*", { count: "exact", head: true });
    expect(count).toBe(DEFAULT_TOPICS);
  });

  it("leaves a user with custom or renamed topics alone, and never duplicates", async () => {
    const { client, id } = await createUser();
    await admin.from("topics").update({ name: "My Stacks" }).eq("user_id", id).eq("name", "Stack");
    await admin.from("topics").delete().eq("user_id", id).eq("name", "Greedy");
    await runBackfill();
    await runBackfill();
    const { data } = await client.from("topics").select("name");
    expect(data).toHaveLength(DEFAULT_TOPICS - 1);
    expect(data?.map((topic) => topic.name)).toContain("My Stacks");
    expect(data?.map((topic) => topic.name)).not.toContain("Stack");
    expect(data?.map((topic) => topic.name)).not.toContain("Greedy");
  });
});
