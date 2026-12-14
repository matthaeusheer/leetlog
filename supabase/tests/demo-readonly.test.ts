import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { admin, createUser, type TestUser } from "./helpers";

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

/** The user tables, read from the migration so a new table is flagged here. */
const migration = readFileSync(
  new URL("../migrations/20261125000001_demo_readonly.sql", import.meta.url),
  "utf8",
);
const TABLES = [...(migration.match(/array\[([^\]]+)\]/)?.[1] ?? "").matchAll(/'(\w+)'/g)].map(
  (m) => m[1],
);

async function sql<T = Record<string, unknown>>(text: string): Promise<T[]> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text)).rows as T[];
  } finally {
    await client.end();
  }
}

/** A user the database treats as the demo user, with one of each row to try to change. */
async function createDemoUser() {
  const demo = await createUser();
  await admin.from("profiles").update({ is_demo: true, plan: "lifetime" }).eq("user_id", demo.id);
  const ids = await seedRows(demo);
  return { demo, ids };
}

async function seedRows(owner: TestUser) {
  const topic = await admin
    .from("topics")
    .insert({ user_id: owner.id, name: "T" })
    .select()
    .single();
  const problem = await admin
    .from("problems")
    .insert({ user_id: owner.id, name: "P", topic_id: topic.data?.id })
    .select()
    .single();
  const other = await admin
    .from("problems")
    .insert({ user_id: owner.id, name: "P2" })
    .select()
    .single();
  const attempt = await admin
    .from("attempts")
    .insert({ user_id: owner.id, problem_id: problem.data?.id as string })
    .select()
    .single();
  const template = await admin
    .from("templates")
    .insert({ user_id: owner.id, name: "Tpl" })
    .select()
    .single();
  const code = await admin
    .from("code_examples")
    .insert({ user_id: owner.id, template_id: template.data?.id as string, title: "c", code: "x" })
    .select()
    .single();
  const pattern = await admin
    .from("patterns")
    .insert({ user_id: owner.id, title: "Pat", rule: "r" })
    .select()
    .single();
  const link = await admin
    .from("links")
    .insert({
      user_id: owner.id,
      a_kind: "problem",
      a_id: problem.data?.id as string,
      b_kind: "problem",
      b_id: other.data?.id as string,
    })
    .select()
    .single();
  return {
    topics: topic.data?.id as string,
    problems: problem.data?.id as string,
    attempts: attempt.data?.id as string,
    templates: template.data?.id as string,
    code_examples: code.data?.id as string,
    patterns: pattern.data?.id as string,
    links: link.data?.id as string,
  } as Record<string, string>;
}

const insertFor = (table: string, ids: Record<string, string>): Record<string, unknown> =>
  ({
    topics: { name: `new-${randomUUID()}` },
    problems: { name: `new-${randomUUID()}` },
    attempts: { problem_id: ids.problems },
    templates: { name: `new-${randomUUID()}` },
    code_examples: { template_id: ids.templates, title: "n", code: "n" },
    patterns: { title: `new-${randomUUID()}`, rule: "r" },
    links: { a_kind: "topic", a_id: ids.topics, b_kind: "template", b_id: ids.templates },
  })[table] ?? {};

describe("demo user is read-only in the database", () => {
  it("covers the 7 user tables", () => {
    expect(TABLES).toEqual([
      "topics",
      "problems",
      "attempts",
      "templates",
      "code_examples",
      "patterns",
      "links",
    ]);
  });

  it("has the demo policies on every table that has the owner policy", async () => {
    const owner = await sql<{ tablename: string }>(
      `select tablename from pg_policies where schemaname = 'public'
         and policyname = 'owner can do everything'`,
    );
    expect(owner.map((row) => row.tablename).sort()).toEqual([...TABLES].sort());
    for (const table of TABLES) {
      const rows = await sql<{ cmd: string }>(
        `select cmd from pg_policies where schemaname = 'public' and tablename = '${table}'
           and permissive = 'RESTRICTIVE' and policyname like 'demo is read-only%'`,
      );
      expect(rows.map((row) => row.cmd).sort(), table).toEqual(["DELETE", "INSERT", "UPDATE"]);
    }
  });

  it("denies insert, update and delete on every table but still reads", async () => {
    const { demo, ids } = await createDemoUser();
    for (const table of TABLES) {
      const read = await demo.client.from(table as "topics").select("id");
      expect(read.error, `read ${table}`).toBeNull();
      expect(read.data?.length, `read ${table}`).toBeGreaterThan(0);

      const insert = await demo.client
        .from(table as "topics")
        .insert(insertFor(table, ids) as never);
      expect(insert.error, `insert ${table}`).not.toBeNull();

      const update = await demo.client
        .from(table as "topics")
        .update({ created_at: new Date().toISOString() } as never)
        .eq("id", ids[table])
        .select();
      expect(update.data ?? [], `update ${table}`).toEqual([]);

      const del = await demo.client
        .from(table as "topics")
        .delete()
        .eq("id", ids[table])
        .select();
      expect(del.data ?? [], `delete ${table}`).toEqual([]);

      const still = await admin
        .from(table as "topics")
        .select("id")
        .eq("id", ids[table]);
      expect(still.data?.length, `${table} row survives`).toBe(1);
    }
  });

  it("leaves a normal user's writes alone", async () => {
    const user = await createUser();
    const { data: topic, error } = await user.client
      .from("topics")
      .insert({ name: "mine" })
      .select()
      .single();
    expect(error).toBeNull();
    const update = await user.client
      .from("topics")
      .update({ name: "renamed" })
      .eq("id", topic?.id as string)
      .select();
    expect(update.data).toHaveLength(1);
    const del = await user.client
      .from("topics")
      .delete()
      .eq("id", topic?.id as string)
      .select();
    expect(del.data).toHaveLength(1);
  });

  it("cannot touch profiles, including the demo flag and Plan", async () => {
    const { demo } = await createDemoUser();
    await demo.client
      .from("profiles")
      .update({ is_demo: false, plan: "free" })
      .eq("user_id", demo.id);
    await demo.client.from("profiles").delete().eq("user_id", demo.id);
    const insert = await demo.client.from("profiles").insert({ user_id: randomUUID() });
    expect(insert.error).not.toBeNull();
    const { data } = await admin.from("profiles").select("*").eq("user_id", demo.id).single();
    expect(data).toMatchObject({ is_demo: true, plan: "lifetime" });
  });

  it("fails closed: a signed-in user without a profile row cannot write", async () => {
    const user = await createUser();
    const ok = await user.client.from("topics").insert({ user_id: user.id, name: "before" });
    expect(ok.error).toBeNull();
    await admin.from("profiles").delete().eq("user_id", user.id);
    const blocked = await user.client.from("topics").insert({ user_id: user.id, name: "after" });
    expect(blocked.error).not.toBeNull();
    const { data } = await user.client.rpc("is_demo");
    expect(data).toBe(true);
  });

  it("only exposes the expected functions to signed-in users", async () => {
    const rows = await sql<{ proname: string; prosecdef: boolean }>(
      `select p.proname, p.prosecdef
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype
          and has_function_privilege('authenticated', p.oid, 'execute')
        order by p.proname`,
    );
    // Read-only helpers. A new entry fails this test on purpose: review it for demo safety first
    // (a SECURITY DEFINER function bypasses RLS, so it could write as the demo user).
    expect(rows.map((row) => row.proname)).toEqual([
      "adopt_library_item",
      "dashboard_stats",
      "due_items",
      "headline_text",
      "is_assessment_user",
      "is_demo",
      "library_item_body",
      "library_record_recall",
      "neetcode150_numbers",
      "record_activity",
      "request_assessment",
      "search",
      "search_text",
      "to_prefix_query",
    ]);
    // The Library's definer functions: adoption and recall refuse the demo user themselves (tested in
    // library.test.ts); library_item_body only reads. request_assessment refuses the demo user
    // (tested in assessment.test.ts). record_activity writes nothing for the demo user (tested in
    // user-activity.test.ts).
    expect(rows.filter((row) => row.prosecdef).map((row) => row.proname)).toEqual([
      "adopt_library_item",
      "is_demo",
      "library_item_body",
      "library_record_recall",
      "record_activity",
      "request_assessment",
    ]);
  });
});
