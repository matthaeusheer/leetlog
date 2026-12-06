import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createUser } from "./helpers";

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

describe("insights.events and insights.app_errors", () => {
  const columnsOf = async (view: string) =>
    (
      await asPostgres<{ column_name: string }>(`
        select column_name from information_schema.columns
        where table_schema = 'insights' and table_name = '${view}' order by ordinal_position`)
    ).map((r) => r.column_name);

  it("expose only time, name and props for events, and no ids for App errors", async () => {
    expect(await columnsOf("events")).toEqual(["created_at", "name", "props"]);
    expect(await columnsOf("app_errors")).toEqual([
      "created_at",
      "source",
      "route",
      "name",
      "message",
      "digest",
    ]);
  });

  it("show what the service role wrote, split by kind", async () => {
    const tag = randomBytes(4).toString("hex");
    const { error } = await admin.from("telemetry_events").insert([
      { kind: "event", name: "login", props: { method: "password", tag } },
      { kind: "error", name: "TypeError", source: "app", message: `boom ${tag}`, digest: tag },
    ]);
    expect(error).toBeNull();
    try {
      const events = await reader.query(
        "select name, props->>'method' as method from insights.events where props->>'tag' = $1",
        [tag],
      );
      expect(events.rows).toEqual([{ name: "login", method: "password" }]);
      const errors = await reader.query(
        "select source, name, message from insights.app_errors where digest = $1",
        [tag],
      );
      expect(errors.rows).toEqual([{ source: "app", name: "TypeError", message: `boom ${tag}` }]);
    } finally {
      await asPostgres(
        `delete from public.telemetry_events where digest = '${tag}' or props->>'tag' = '${tag}'`,
      );
    }
  });

  it("the table rejects long messages, big props and messages on events", async () => {
    const tooLong = await admin
      .from("telemetry_events")
      .insert({ kind: "error", name: "Error", message: "x".repeat(301) });
    expect(tooLong.error).not.toBeNull();
    const tooBig = await admin
      .from("telemetry_events")
      .insert({ kind: "event", name: "login", props: { pad: "x".repeat(2000) } });
    expect(tooBig.error).not.toBeNull();
    const mixed = await admin
      .from("telemetry_events")
      .insert({ kind: "event", name: "login", message: "free text" });
    expect(mixed.error).not.toBeNull();
  });

  it("the table is closed to signed-in users and to the reader", async () => {
    const user = await createUser();
    const read = await user.client.from("telemetry_events").select("*");
    expect(read.error).not.toBeNull();
    const write = await user.client
      .from("telemetry_events")
      .insert({ kind: "event", name: "login" });
    expect(write.error).not.toBeNull();
    expect(await readerError("select 1 from public.telemetry_events limit 1")).toMatch(
      /permission denied/,
    );
  });
});

describe("insights.payments", () => {
  it("exposes no ids: time, Plan, kind, amount, currency and the Seeded-account flag", async () => {
    const rows = await asPostgres<{ column_name: string }>(`
      select column_name from information_schema.columns
      where table_schema = 'insights' and table_name = 'payments' order by ordinal_position`);
    expect(rows.map((r) => r.column_name)).toEqual([
      "paid_at",
      "plan",
      "kind",
      "amount",
      "currency",
      "seeded",
    ]);
  });

  it("shows what the webhook recorded, while the table stays closed to the reader", async () => {
    const tag = `in_dbtest_${randomBytes(4).toString("hex")}`;
    const paidAt = "2026-01-02T03:04:05.000Z";
    const { error } = await admin.from("payments").insert({
      stripe_object_id: tag,
      plan: "pro",
      kind: "renewal",
      amount: 500,
      currency: "usd",
      paid_at: paidAt,
    });
    expect(error).toBeNull();
    try {
      const { rows } = await reader.query(
        "select plan, kind, amount, currency, seeded from insights.payments where paid_at = $1",
        [paidAt],
      );
      expect(rows).toContainEqual({
        plan: "pro",
        kind: "renewal",
        amount: 500,
        currency: "usd",
        seeded: false,
      });
      expect(await readerError("select 1 from public.payments limit 1")).toMatch(
        /permission denied/,
      );
    } finally {
      await asPostgres(`delete from public.payments where stripe_object_id = '${tag}'`);
    }
  });
});

describe("insights.price_feedback", () => {
  it("exposes no ids: time, Plan, price, sender kind and note", async () => {
    const rows = await asPostgres<{ column_name: string }>(`
      select column_name from information_schema.columns
      where table_schema = 'insights' and table_name = 'price_feedback' order by ordinal_position`);
    expect(rows.map((r) => r.column_name)).toEqual([
      "created_at",
      "plan",
      "price_cents",
      "viewer",
      "note",
    ]);
  });

  it("shows what the service role wrote, while the table stays closed to the reader", async () => {
    const tag = `dbtest ${randomBytes(4).toString("hex")}`;
    const { error } = await admin
      .from("price_feedback")
      .insert({ plan: "lifetime", price_cents: 4000, viewer: "visitor", note: tag });
    expect(error).toBeNull();
    try {
      const { rows } = await reader.query(
        "select plan, price_cents, viewer from insights.price_feedback where note = $1",
        [tag],
      );
      expect(rows).toEqual([{ plan: "lifetime", price_cents: 4000, viewer: "visitor" }]);
      expect(await readerError("select 1 from public.price_feedback limit 1")).toMatch(
        /permission denied/,
      );
    } finally {
      await asPostgres(`delete from public.price_feedback where note = '${tag}'`);
    }
  });

  it.each([
    ["an unknown Plan", { plan: "free", price_cents: 100, viewer: "visitor" }],
    ["a negative price", { plan: "pro", price_cents: -1, viewer: "visitor" }],
    ["a price over $1,000", { plan: "pro", price_cents: 100_001, viewer: "visitor" }],
    ["an unknown sender kind", { plan: "pro", price_cents: 100, viewer: "admin" }],
    [
      "a note over 500 characters",
      { plan: "pro", price_cents: 100, viewer: "free", note: "x".repeat(501) },
    ],
    ["an empty note", { plan: "pro", price_cents: 100, viewer: "free", note: "" }],
  ])("the table rejects %s", async (_label, row) => {
    const { error } = await admin.from("price_feedback").insert(row);
    expect(error).not.toBeNull();
  });

  it("the table is closed to visitors and signed-in users: no read, no insert", async () => {
    const user = await createUser();
    const row = { plan: "pro", price_cents: 100, viewer: "visitor" };
    for (const [who, client] of [
      ["anon", anon],
      ["authenticated", user.client],
    ] as const) {
      const read = await client.from("price_feedback").select("*");
      expect(read.error, `${who} read`).not.toBeNull();
      const write = await client.from("price_feedback").insert(row);
      expect(write.error, `${who} insert`).not.toBeNull();
    }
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
