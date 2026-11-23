import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

// The `insights` schema (ADR 0013): Grafana's login role, a member of
// insights_reader, may read the views and nothing else. The API roles get nothing.

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

async function asPostgres<T = Record<string, unknown>>(text: string): Promise<T[]> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text)).rows as T[];
  } finally {
    await client.end();
  }
}

// A throwaway login role in insights_reader, like the per-environment Grafana login.
const login = `insights_dbtest_${randomBytes(4).toString("hex")}`;
const loginPassword = randomBytes(16).toString("hex");
let reader: Client;

beforeAll(async () => {
  await asPostgres(
    `create role ${login} login password '${loginPassword}' in role insights_reader`,
  );
  const url = new URL(dbUrl);
  url.username = login;
  url.password = loginPassword;
  reader = new Client({ connectionString: url.toString() });
  await reader.connect();
});

afterAll(async () => {
  await reader?.end();
  await asPostgres(`drop role if exists ${login}`);
});

/** Run `text` as the reader; resolves to the error message, or null when it worked. */
async function readerError(text: string): Promise<string | null> {
  try {
    await reader.query(text);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

describe("insights.users", () => {
  it("exposes only created, last sign-in, Plan and the Seeded-account flag", async () => {
    const rows = await asPostgres<{ column_name: string }>(`
      select column_name from information_schema.columns
      where table_schema = 'insights' and table_name = 'users' order by ordinal_position`);
    expect(rows.map((r) => r.column_name)).toEqual([
      "created_at",
      "last_sign_in_at",
      "plan",
      "seeded",
    ]);
  });

  it("is readable by the reader and flags Seeded accounts", async () => {
    const user = await createUser();
    const demoEmail = `insights-demo-${randomBytes(4).toString("hex")}@example.test`;
    const { data: demo } = await admin.auth.admin.createUser({
      email: demoEmail,
      password: randomBytes(16).toString("hex"),
      email_confirm: true,
    });
    const demoId = demo.user?.id as string;
    try {
      await admin.from("profiles").update({ is_demo: true }).eq("user_id", demoId);
      // The view has no ids, so find each account by its exact creation time.
      const counts = await asPostgres<{ id: string; created: string }>(
        `select id, created_at::text as created from auth.users where id in ('${user.id}', '${demoId}')`,
      );
      const created = new Map(counts.map((r) => [r.id, r.created]));
      const flagOf = async (id: string) => {
        const { rows } = await reader.query(
          "select seeded, plan from insights.users where created_at = $1::timestamptz",
          [created.get(id)],
        );
        return rows;
      };
      expect(await flagOf(user.id)).toEqual([{ seeded: false, plan: "free" }]);
      expect(await flagOf(demoId)).toEqual([{ seeded: true, plan: "free" }]);
    } finally {
      await admin.auth.admin.deleteUser(demoId);
    }
  });

  it("flags the Personas as Seeded accounts by their fixed ids", async () => {
    const personas = await asPostgres<{ n: number }>(
      `select count(*)::int as n from auth.users where id::text like 'd0000000-0000-4000-8000-%'`,
    );
    const { rows } = await reader.query(
      "select count(*)::int as n from insights.users where seeded",
    );
    expect(rows[0].n).toBeGreaterThanOrEqual(personas[0].n);
  });
});

describe("insights_reader", () => {
  it("cannot read public tables or auth.users", async () => {
    for (const table of ["public.profiles", "public.problems", "auth.users"]) {
      expect(await readerError(`select 1 from ${table} limit 1`), table).toMatch(
        /permission denied/,
      );
    }
  });

  it("has select on every insights view and nothing beyond select", async () => {
    const rows = await asPostgres<{ name: string; sel: boolean; other: boolean }>(`
      select c.relname as name,
        has_table_privilege('insights_reader', c.oid, 'select') as sel,
        has_table_privilege('insights_reader', c.oid, 'insert,update,delete,truncate,references,trigger') as other
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'insights'`);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row, row.name).toMatchObject({ sel: true, other: false });
  });

  it("cannot log in by itself", async () => {
    const rows = await asPostgres<{ rolcanlogin: boolean }>(
      "select rolcanlogin from pg_roles where rolname = 'insights_reader'",
    );
    expect(rows).toEqual([{ rolcanlogin: false }]);
  });
});

describe("the API roles and insights", () => {
  it("anon and authenticated cannot use the schema", async () => {
    for (const role of ["anon", "authenticated"]) {
      const rows = await asPostgres<{ usage: boolean }>(
        `select has_schema_privilege('${role}', 'insights', 'usage') as usage`,
      );
      expect(rows, role).toEqual([{ usage: false }]);
    }
  });

  it("a signed-in user cannot reach the view through the Data API", async () => {
    const user = await createUser();
    const client = user.client as unknown as SupabaseClient;
    const { error } = await client.schema("insights").from("users").select("*");
    expect(error).not.toBeNull();
  });
});
