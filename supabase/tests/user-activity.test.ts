import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createUser, type TestUser } from "./helpers";

// Minutes in app and Visits (ADR 0026): written only by record_activity(), read by
// Grafana through insights.user_days and insights.user_accounts.

const dbUrl = process.env.SUPABASE_TEST_DB_URL;
if (!dbUrl) throw new Error("Missing SUPABASE_TEST_DB_URL. Run these tests with `pnpm test:db`.");

async function asPostgres<T = Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return (await client.query(text, values)).rows as T[];
  } finally {
    await client.end();
  }
}

type Day = { day: string; active_minutes: number; visits: number };

const daysOf = (userId: string) =>
  asPostgres<Day>(
    `select day::text, active_minutes, visits from public.user_activity_days
     where user_id = $1 order by day`,
    [userId],
  );

/** Moves the user's activity back in time, as if the last ping was `seconds` ago. */
const ageBy = (userId: string, seconds: number) =>
  asPostgres(
    `update public.user_activity_days
     set last_seen_at = last_seen_at - make_interval(secs => $2),
         first_seen_at = first_seen_at - make_interval(secs => $2)
     where user_id = $1`,
    [userId, seconds],
  );

const ping = async (user: TestUser, tz: string | null = "UTC") => {
  const { error } = await user.client.rpc("record_activity", tz === null ? {} : { p_tz: tz });
  expect(error).toBeNull();
};

const utcToday = async () =>
  (await asPostgres<{ d: string }>(`select (now() at time zone 'UTC')::date::text as d`))[0].d;

describe("record_activity", () => {
  it("counts the first ping as a minute and a Visit, ignores a ping under 50 s", async () => {
    const user = await createUser();
    await ping(user);
    await ping(user);
    expect(await daysOf(user.id)).toEqual([
      { day: await utcToday(), active_minutes: 1, visits: 1 },
    ]);
  });

  it("adds a minute after 50 s, and a Visit only after more than 30 min away", async () => {
    const user = await createUser();
    await ping(user);
    await ageBy(user.id, 60);
    await ping(user);
    await ageBy(user.id, 29 * 60);
    await ping(user);
    await ageBy(user.id, 31 * 60);
    await ping(user);
    expect(await daysOf(user.id)).toEqual([
      { day: await utcToday(), active_minutes: 4, visits: 2 },
    ]);
  });

  it("dates the day in the user's timezone, and falls back to UTC for an unknown one", async () => {
    const ahead = await createUser();
    await ping(ahead, "Pacific/Kiritimati");
    const [{ d }] = await asPostgres<{ d: string }>(
      `select (now() at time zone 'Pacific/Kiritimati')::date::text as d`,
    );
    expect((await daysOf(ahead.id)).map((r) => r.day)).toEqual([d]);

    for (const tz of ["Not/AZone", "x".repeat(100), null]) {
      const user = await createUser();
      await ping(user, tz);
      expect((await daysOf(user.id)).map((r) => r.day)).toEqual([await utcToday()]);
    }
  });

  it("keeps a session that runs past midnight one Visit", async () => {
    const user = await createUser();
    // Yesterday's last ping 5 minutes ago: today's first ping continues that Visit.
    await asPostgres(
      `insert into public.user_activity_days (user_id, day, active_minutes, visits, first_seen_at, last_seen_at)
       values ($1, (now() at time zone 'UTC')::date - 1, 3, 1, now() - interval '1 hour', now() - interval '5 minutes')`,
      [user.id],
    );
    await ping(user);
    const days = await daysOf(user.id);
    expect(days[1]).toEqual({ day: await utcToday(), active_minutes: 1, visits: 0 });
  });

  it("cannot be called signed out, and the table stays closed to users", async () => {
    const { error } = await anon.rpc("record_activity", { p_tz: "UTC" });
    expect(error).not.toBeNull();
    const user = await createUser();
    await ping(user);
    const { data } = await user.client.from("user_activity_days" as never).select("*");
    expect(data ?? []).toEqual([]);
    const write = await user.client
      .from("user_activity_days" as never)
      .insert({ user_id: user.id, day: "2026-01-01", active_minutes: 999 } as never);
    expect(write.error).not.toBeNull();
  });

  it("records nothing for the demo user", async () => {
    const demo = await createUser();
    await admin.from("profiles").update({ is_demo: true }).eq("user_id", demo.id);
    await ping(demo);
    expect(await daysOf(demo.id)).toEqual([]);
  });

  it("is removed with the account", async () => {
    const user = await createUser();
    await ping(user);
    await admin.auth.admin.deleteUser(user.id);
    expect(await daysOf(user.id)).toEqual([]);
  });
});

describe("insights.user_days and insights.user_accounts", () => {
  const login = `insights_dbtest_${randomBytes(4).toString("hex")}`;
  const loginPassword = randomBytes(16).toString("hex");
  let reader: Client;

  beforeAll(async () => {
    await asPostgres(
      `create role ${login} login password '${loginPassword}' in role insights_reader`,
    );
    const url = new URL(dbUrl as string);
    url.username = login;
    url.password = loginPassword;
    reader = new Client({ connectionString: url.toString() });
    await reader.connect();
  });

  afterAll(async () => {
    await reader?.end();
    await asPostgres(`drop role if exists ${login}`);
  });

  const columnsOf = async (view: string) =>
    (
      await asPostgres<{ column_name: string }>(
        `select column_name from information_schema.columns
         where table_schema = 'insights' and table_name = $1 order by ordinal_position`,
        [view],
      )
    ).map((r) => r.column_name);

  it("expose counts only, no text the user wrote", async () => {
    expect(await columnsOf("user_days")).toEqual([
      "user_id",
      "day",
      "attempts",
      "new_problems",
      "active_minutes",
      "visits",
    ]);
    expect(await columnsOf("user_accounts")).toEqual([
      "user_id",
      "email",
      "display_name",
      "plan",
      "seeded",
      "created_at",
      "last_sign_in_at",
      "problems",
      "attempts",
      "submissions",
      "last_active_on",
    ]);
  });

  it("join Attempts, new Problems and Minutes in app per Usage day", async () => {
    const user = await createUser();
    const today = await utcToday();
    const { data: problem, error } = await user.client
      .from("problems")
      .insert({ name: `Users view ${randomBytes(3).toString("hex")}` })
      .select("id")
      .single();
    expect(error).toBeNull();
    const pid = problem?.id as string;
    const attempts = await user.client.from("attempts").insert([
      { problem_id: pid, attempted_on: today },
      { problem_id: pid, attempted_on: today },
      { problem_id: pid, attempted_on: "2026-01-05" },
    ]);
    expect(attempts.error).toBeNull();
    await ping(user);

    const { rows } = await reader.query(
      `select day::text, attempts, new_problems, active_minutes, visits
       from insights.user_days where user_id = $1 order by day`,
      [user.id],
    );
    expect(rows).toEqual([
      { day: "2026-01-05", attempts: 1, new_problems: 0, active_minutes: 0, visits: 0 },
      { day: today, attempts: 2, new_problems: 1, active_minutes: 1, visits: 1 },
    ]);

    const account = await reader.query(
      `select email, plan, seeded, problems, attempts, submissions, last_active_on::text
       from insights.user_accounts where user_id = $1`,
      [user.id],
    );
    expect(account.rows).toEqual([
      {
        email: user.email,
        plan: "free",
        seeded: false,
        problems: 1,
        attempts: 3,
        submissions: 0,
        last_active_on: today,
      },
    ]);
  });

  it("stay closed to the API roles", async () => {
    const user = await createUser();
    for (const view of ["user_days", "user_accounts"]) {
      const { error } = await user.client
        .schema("insights" as never)
        .from(view)
        .select("*");
      expect(error).not.toBeNull();
    }
    const grants = await asPostgres<{ n: number }>(
      `select count(*)::int as n from information_schema.role_table_grants
       where table_schema = 'insights' and table_name in ('user_days', 'user_accounts')
         and grantee in ('anon', 'authenticated', 'PUBLIC')`,
    );
    expect(grants[0].n).toBe(0);
  });
});
