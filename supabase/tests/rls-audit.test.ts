import { Client } from "pg";
import { describe, expect, it } from "vitest";

// A catalog-driven audit of the `public` schema (docs/specs/security-hardening.md).
// It reads tables and policies from Postgres, so a table added by a later
// migration is covered automatically and fails here until it is secured.

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

async function sql<T = Record<string, unknown>>(text: string): Promise<T[]> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text)).rows as T[];
  } finally {
    await client.end();
  }
}

const WRITES = ["insert", "update", "delete"] as const;

/** Names of tables in `public` for which `predicate` (SQL over alias `c`) holds. */
async function tablesWhere(predicate: string): Promise<string[]> {
  const rows = await sql<{ name: string }>(`
    select c.relname as name
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and (${predicate})
    order by 1`);
  return rows.map((r) => r.name);
}

describe("RLS audit: every table in public", () => {
  it("has at least the expected tables (the audit is not vacuous)", async () => {
    const tables = await tablesWhere("true");
    expect(tables).toEqual(
      expect.arrayContaining([
        "problems",
        "attempts",
        "profiles",
        "payments",
        "stripe_events",
        "telemetry_events",
        "assessments",
        "assessment_users",
        "price_feedback",
      ]),
    );
  });

  it("has row level security enabled", async () => {
    expect(await tablesWhere("not c.relrowsecurity")).toEqual([]);
  });

  it("is invisible to the anon role: no privilege of any kind", async () => {
    const exposed = await tablesWhere(
      `has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')`,
    );
    expect(exposed).toEqual([]);
  });

  it("gives authenticated no privilege that no policy backs", async () => {
    // A write grant without a write policy is dead weight today and a trap tomorrow.
    for (const verb of WRITES) {
      const policyFor = `exists (select 1 from pg_policies p where p.schemaname = 'public'
        and p.tablename = c.relname and p.cmd in ('ALL', '${verb.toUpperCase()}')
        and p.permissive = 'PERMISSIVE' and 'authenticated' = any (p.roles))`;
      const unbacked = await tablesWhere(
        `has_table_privilege('authenticated', c.oid, '${verb}') and not ${policyFor}`,
      );
      expect(unbacked, `authenticated can ${verb} without a policy`).toEqual([]);
    }
    expect(
      await tablesWhere(`has_table_privilege('authenticated', c.oid, 'truncate')`),
      "authenticated can truncate",
    ).toEqual([]);
  });

  it("has no policy that applies to anon or public", async () => {
    const rows = await sql<{ tablename: string; policyname: string }>(`
      select tablename, policyname from pg_policies
      where schemaname = 'public' and (roles && array['anon', 'public']::name[])`);
    expect(rows).toEqual([]);
  });

  it("has an owner check (user_id = auth.uid()) on every user-writable table", async () => {
    const rows = await sql<{ tablename: string; qual: string | null; with_check: string | null }>(`
      select tablename, qual, with_check from pg_policies
      where schemaname = 'public' and permissive = 'PERMISSIVE'
        and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE')`);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const text = `${row.qual ?? ""} ${row.with_check ?? ""}`;
      expect(text, `${row.tablename} policy is not scoped to the owner`).toMatch(/auth\.uid\(\)/);
    }
  });

  it("keeps every reference between user tables within one user", async () => {
    // Foreign-key checks run without RLS: a key on the id alone accepts another user's row.
    // Between two tables with a user_id, the key must be (user_id, <ref>) on both sides.
    const rows = await sql<{ name: string }>(`
      select con.conrelid::regclass || '.' || con.conname as name
      from pg_constraint con
      join pg_attribute own on own.attrelid = con.conrelid and own.attname = 'user_id'
      join pg_attribute ref on ref.attrelid = con.confrelid and ref.attname = 'user_id'
      where con.contype = 'f' and con.connamespace = 'public'::regnamespace
        and con.confrelid::regclass::text not like 'auth.%'
        and not (own.attnum = any (con.conkey) and ref.attnum = any (con.confkey))
      order by 1`);
    expect(rows.map((r) => r.name)).toEqual([]);
  });

  it("makes the demo user read-only on every table users can write", async () => {
    // Needs the demo migrations (PR #32): restrictive policies for each write verb.
    const writable = await tablesWhere(
      `exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname
         and p.permissive = 'PERMISSIVE' and p.cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE'))`,
    );
    expect(writable.length).toBeGreaterThan(0);
    const restrictive = await sql<{ tablename: string; cmd: string }>(`
      select tablename, cmd from pg_policies
      where schemaname = 'public' and permissive = 'RESTRICTIVE' and coalesce(qual, '') || coalesce(with_check, '') like '%is_demo%'`);
    for (const table of writable) {
      for (const verb of WRITES) {
        const covered = restrictive.some(
          (p) => p.tablename === table && (p.cmd === verb.toUpperCase() || p.cmd === "ALL"),
        );
        expect(covered, `${table} lacks a demo read-only policy for ${verb}`).toBe(true);
      }
    }
  });
});

describe("RLS audit: functions in public", () => {
  it("lets anon and public execute none of them", async () => {
    // Postgres grants EXECUTE to PUBLIC by default, so each function must opt out.
    // SECURITY DEFINER ones run with their owner's rights: the real danger.
    const rows = await sql<{ name: string; definer: boolean }>(`
      select p.oid::regprocedure::text as name, p.prosecdef as definer
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind in ('f', 'p')
        and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
        and (has_function_privilege('anon', p.oid, 'execute'))
      order by 1`);
    expect(rows.map((r) => `${r.definer ? "definer " : ""}${r.name}`)).toEqual([]);
  });
});

describe("RLS audit: the insights schema", () => {
  // Views for Grafana (ADR 0013): only insights_reader may read them.
  it("is not usable by anon, authenticated or public", async () => {
    const rows = await sql<{ role: string }>(`
      select r as role from unnest(array['anon', 'authenticated']) r
      where has_schema_privilege(r, 'insights', 'usage')
      union all
      select 'public' from pg_namespace n, aclexplode(n.nspacl) a
      where n.nspname = 'insights' and a.grantee = 0`);
    expect(rows).toEqual([]);
  });

  it("grants anon, authenticated and public nothing on any relation", async () => {
    const rows = await sql<{ name: string }>(`
      select c.relname as name
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'insights' and (
        has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')
        or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete,truncate,references,trigger')
        or exists (select 1 from aclexplode(c.relacl) a where a.grantee = 0))
      order by 1`);
    expect(rows).toEqual([]);
    const all = await sql(`select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'insights'`);
    expect(all.length, "the audit is not vacuous").toBeGreaterThan(0);
  });
});

describe("RLS audit: the assessment schema", () => {
  // The worker's functions (ADR 0023): only assessment_worker may execute them.
  it("is not usable by anon, authenticated or public", async () => {
    const rows = await sql<{ role: string }>(`
      select r as role from unnest(array['anon', 'authenticated']) r
      where has_schema_privilege(r, 'assessment', 'usage')
      union all
      select 'public' from pg_namespace n, aclexplode(n.nspacl) a
      where n.nspname = 'assessment' and a.grantee = 0`);
    expect(rows).toEqual([]);
  });

  it("lets anon, authenticated and public execute none of its functions", async () => {
    const rows = await sql<{ name: string }>(`
      select p.oid::regprocedure::text as name
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'assessment' and (
        has_function_privilege('anon', p.oid, 'execute')
        or has_function_privilege('authenticated', p.oid, 'execute')
        or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')
        or p.proacl is null)
      order by 1`);
    expect(rows).toEqual([]);
    const all = await sql(`select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'assessment'`);
    expect(all.length, "the audit is not vacuous").toBeGreaterThan(0);
  });
});
