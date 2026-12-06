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
  it('gives every Pattern and Template a Topic, so no page shows a "No topic" section', async () => {
    const user = await demoUser();
    await reset(user.id);
    const noTopicPatterns = await sql(
      `select p.title from public.patterns p
        where p.user_id = $1 and not exists (
          select 1 from public.links l
          where l.user_id = $1 and (
            (l.a_kind = 'pattern' and l.a_id = p.id and l.b_kind = 'topic') or
            (l.b_kind = 'pattern' and l.b_id = p.id and l.a_kind = 'topic')))`,
      [user.id],
    );
    expect(noTopicPatterns).toEqual([]);
    const noTopicTemplates = await sql(
      "select name from public.templates where user_id = $1 and topic_id is null",
      [user.id],
    );
    expect(noTopicTemplates).toEqual([]);
  });

  it("builds a populated log and is idempotent, keeping the user id and Lifetime Plan", async () => {
    const user = await demoUser();
    await reset(user.id);
    const first = await snapshot(user.id);
    expect(first.problems).toBeGreaterThanOrEqual(50);
    expect(first.problems).toBeLessThanOrEqual(70);
    expect(first.attempts).toBeGreaterThan(first.problems);
    expect(first.templates).toBeGreaterThanOrEqual(5);
    expect(first.patterns).toBeGreaterThanOrEqual(6);
    expect(first.links).toBeGreaterThan(35);

    await reset(user.id);
    expect(await snapshot(user.id)).toEqual(first);

    const { data: profile } = await admin
      .from("profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();
    expect(profile).toMatchObject({ user_id: user.id, plan: "lifetime", is_demo: true });
  });

  it("has exactly two redo dates, one due today and one coming up, relative to today", async () => {
    const user = await demoUser();
    await reset(user.id);
    const offsets = await sql<{ offset: number }>(
      `select (redo_on - current_date) as "offset" from public.attempts
        where user_id = $1 and redo_on is not null order by 1`,
      [user.id],
    );
    expect(offsets.map((row) => Number(row.offset))).toEqual([0, 4]);
    // ...and the dashboard's Due panel sees the one that is due.
    const due = await user.client.rpc("due_items");
    expect(due.error).toBeNull();
    expect(due.data?.length).toBeGreaterThanOrEqual(1);
  });

  it("has recent activity and an older active phase, so the heatmap tells a story", async () => {
    const user = await demoUser();
    await reset(user.id);
    const [row] = await sql<{ latest: number; recent: string; old_phase: string; quiet: string }>(
      `select (current_date - max(attempted_on)) as latest,
              count(distinct attempted_on) filter (where attempted_on >= current_date - 44) as recent,
              count(distinct attempted_on) filter (
                where attempted_on between current_date - 142 and current_date - 108) as old_phase,
              count(distinct attempted_on) filter (
                where attempted_on between current_date - 100 and current_date - 50) as quiet
         from public.attempts where user_id = $1`,
      [user.id],
    );
    expect(Number(row?.latest)).toBe(0);
    expect(Number(row?.recent)).toBeGreaterThanOrEqual(18);
    expect(Number(row?.old_phase)).toBeGreaterThanOrEqual(12);
    expect(Number(row?.quiet)).toBeLessThanOrEqual(6);
  });

  it("is not fully solved, mixes difficulties and includes the user's own Problems", async () => {
    const user = await demoUser();
    await reset(user.id);
    const [row] = await sql<Record<"open" | "easy" | "medium" | "hard" | "own", string>>(
      `select count(*) filter (where not exists (
                select 1 from public.attempts a where a.problem_id = p.id and a.solved <> 'No'
              )) as open,
              count(*) filter (where difficulty = 'Easy') as easy,
              count(*) filter (where difficulty = 'Medium') as medium,
              count(*) filter (where difficulty = 'Hard') as hard,
              count(*) filter (where leetcode_number is null) as own
         from public.problems p where user_id = $1`,
      [user.id],
    );
    expect(Number(row?.open)).toBeGreaterThanOrEqual(4);
    expect(Number(row?.easy)).toBeGreaterThan(10);
    expect(Number(row?.medium)).toBeGreaterThan(20);
    expect(Number(row?.hard)).toBeGreaterThanOrEqual(3);
    expect(Number(row?.own)).toBeGreaterThanOrEqual(6);
  });

  it("keeps the default Hash Map Template, linked to several Problems", async () => {
    const user = await demoUser();
    await reset(user.id);
    const { data: templates } = await admin
      .from("templates")
      .select("id")
      .eq("user_id", user.id)
      .eq("name", "Hash Map");
    expect(templates).toHaveLength(1);
    const id = templates?.[0]?.id as string;
    const { count } = await admin
      .from("links")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .or(`a_id.eq.${id},b_id.eq.${id}`);
    expect(count).toBeGreaterThanOrEqual(5);
  });

  it("seeds Submissions on recent Attempts, none in the future, in order within their Attempt's day", async () => {
    const user = await demoUser();
    await reset(user.id);
    const rows = await sql<{ attempt: string; at: Date; future: boolean }>(
      `select s.attempt_id as attempt, s.submitted_at as at, s.submitted_at > now() as future
         from public.submissions s join public.attempts a on a.id = s.attempt_id
        where s.user_id = $1 order by s.attempt_id, s.external_id`,
      [user.id],
    );
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.filter((r) => r.future)).toEqual([]);
    // LeetCode ids grow with time, so ordered by id the times must ascend too.
    for (let i = 1; i < rows.length; i++) {
      const [prev, row] = [rows[i - 1], rows[i]];
      if (prev?.attempt === row?.attempt)
        expect(row?.at.getTime()).toBeGreaterThan(prev?.at.getTime() ?? 0);
    }
  });

  it("leaves other users' data alone", async () => {
    const demo = await demoUser();
    const other = await createUser();
    await other.client.from("problems").insert({ name: "Mine" });
    await reset(demo.id);
    const { data } = await admin.from("problems").select("name").eq("user_id", other.id);
    expect(data?.map((p) => p.name)).toEqual(["Mine"]);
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
