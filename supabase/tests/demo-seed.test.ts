import { readFileSync } from "node:fs";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { admin, createUser } from "./helpers";

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");
const seedSql = readFileSync(new URL("../demo-seed.sql", import.meta.url), "utf8");

async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** A throwaway user flagged as the demo user, with the seed function installed. */
async function demoUser() {
  await sql(seedSql);
  const user = await createUser();
  await admin.from("profiles").update({ is_demo: true }).eq("user_id", user.id);
  return user;
}

const reset = (id: string) => sql("select public.reset_demo($1)", [id]);

async function snapshot(id: string) {
  const [row] = await sql<{
    problems: string;
    attempts: string;
    templates: string;
    patterns: string;
    links: string;
  }>(
    `select (select count(*) from public.problems where user_id = $1) as problems,
            (select count(*) from public.attempts where user_id = $1) as attempts,
            (select count(*) from public.templates where user_id = $1) as templates,
            (select count(*) from public.patterns where user_id = $1) as patterns,
            (select count(*) from public.links where user_id = $1) as links`,
    [id],
  );
  return Object.fromEntries(Object.entries(row ?? {}).map(([key, value]) => [key, Number(value)]));
}

describe("reset_demo()", () => {
  it("builds a populated log and is idempotent, keeping the user id and Lifetime Plan", async () => {
    const user = await demoUser();
    await reset(user.id);
    const first = await snapshot(user.id);
    expect(first.problems).toBeGreaterThanOrEqual(28);
    expect(first.problems).toBeLessThanOrEqual(35);
    expect(first.attempts).toBeGreaterThan(first.problems);
    expect(first.templates).toBeGreaterThanOrEqual(3);
    expect(first.patterns).toBeGreaterThanOrEqual(4);
    expect(first.links).toBeGreaterThan(20);

    await reset(user.id);
    expect(await snapshot(user.id)).toEqual(first);

    const { data: profile } = await admin
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();
    expect(profile).toMatchObject({ user_id: user.id, plan: "lifetime", is_demo: true });
  });

  it("puts due dates at yesterday, today and in three days, relative to today", async () => {
    const user = await demoUser();
    await reset(user.id);
    const offsets = await sql<{ offset: number }>(
      `select distinct (redo_on - current_date) as "offset" from public.attempts
        where user_id = $1 and redo_on is not null order by 1`,
      [user.id],
    );
    const have = offsets.map((row) => Number(row.offset));
    for (const wanted of [-1, 0, 3]) expect(have).toContain(wanted);
    // ...and the dashboard's Due panel sees the overdue ones.
    const due = await user.client.rpc("due_items");
    expect(due.error).toBeNull();
    expect(due.data?.length).toBeGreaterThanOrEqual(2);
  });

  it("has recent activity so the heatmap and streak look alive", async () => {
    const user = await demoUser();
    await reset(user.id);
    const [row] = await sql<{ latest: number; active_days: string }>(
      `select (current_date - max(attempted_on)) as latest, count(distinct attempted_on) as active_days
         from public.attempts where user_id = $1`,
      [user.id],
    );
    expect(Number(row?.latest)).toBeLessThanOrEqual(1);
    expect(Number(row?.active_days)).toBeGreaterThan(20);
  });

  it("leaves other users' data alone", async () => {
    const demo = await demoUser();
    const other = await createUser();
    await other.client.from("problems").insert({ name: "Mine" });
    await reset(demo.id);
    const { data } = await admin.from("problems").select("name").eq("user_id", other.id);
    expect(data?.map((p) => p.name).sort()).toEqual(["First Sample Problem", "Mine"]);
  });

  it("refuses a user that is not the demo user", async () => {
    await sql(seedSql);
    const user = await createUser();
    await expect(reset(user.id)).rejects.toThrow(/no demo user/);
  });

  it("cannot be called by signed-in users", async () => {
    const user = await demoUser();
    const result = await user.client.rpc("reset_demo" as never, { demo_user: user.id } as never);
    expect(result.error).not.toBeNull();
  });
});
