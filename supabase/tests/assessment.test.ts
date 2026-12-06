import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, createUser, type TestUser } from "./helpers";

// Seam: Assessments in the database (ADR 0023). Who may read and request, the request
// limits, and the worker's functions in schema `assessment`, called through a login in
// assessment_worker like the one an operator makes on the VM.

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

const login = `assessment_dbtest_${randomBytes(4).toString("hex")}`;
let worker: Client;

beforeAll(async () => {
  const password = randomBytes(16).toString("hex");
  await asPostgres(`create role ${login} login password '${password}' in role assessment_worker`);
  const url = new URL(dbUrl);
  url.username = login;
  url.password = password;
  worker = new Client({ connectionString: url.toString() });
  await worker.connect();
});

afterAll(async () => {
  await worker?.end();
  await asPostgres(`drop role if exists ${login}`);
  // Leave no Assessment users behind for other runs.
  await asPostgres(
    "delete from public.assessment_users where user_id in (select id from auth.users where email like 'db-test-%')",
  );
});

/** Runs `text` as the worker; resolves to the error message, or null when it worked. */
async function workerError(text: string, values: unknown[] = []): Promise<string | null> {
  try {
    await worker.query(text, values);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

async function assessmentUser(): Promise<TestUser> {
  const user = await createUser();
  await asPostgres("insert into public.assessment_users (user_id) values ($1)", [user.id]);
  return user;
}

/** Inserts an Assessment row directly, `hoursAgo` requested. */
async function seedAssessment(
  userId: string,
  {
    status = "failed",
    hoursAgo = 1,
    report = null as unknown,
    startedMinutesAgo = null as number | null,
  } = {},
): Promise<string> {
  const [row] = await asPostgres<{ id: string }>(
    `insert into public.assessments (user_id, status, requested_at, started_at, finished_at, report)
     values ($1, $2, now() - make_interval(secs => $3::float8 * 3600),
             case when $5::int is null then null else now() - make_interval(mins => $5::int) end,
             case when $2 in ('done', 'failed') then now() - make_interval(secs => $3::float8 * 3600) end, $4)
     returning id`,
    [userId, status, hoursAgo, report === null ? null : JSON.stringify(report), startedMinutesAgo],
  );
  return row.id;
}

const statusOf = async (id: string) =>
  (
    await asPostgres<{ status: string; error: string | null }>(
      "select status, error from public.assessments where id = $1",
      [id],
    )
  )[0];

const request = (user: TestUser) => user.client.rpc("request_assessment");

/** Clears the queue so claim() sees only this test's requests. */
async function emptyQueue() {
  await asPostgres(
    "update public.assessments set status = 'failed', error = 'test', finished_at = now() where status in ('requested', 'running')",
  );
}

describe("reading Assessments", () => {
  it("an Assessment user reads only their own rows", async () => {
    const user = await assessmentUser();
    const other = await assessmentUser();
    await seedAssessment(user.id);
    await seedAssessment(other.id);
    const { data, error } = await user.client.from("assessments").select("user_id");
    expect(error).toBeNull();
    expect(data).toEqual([{ user_id: user.id }]);
    expect((await user.client.from("assessment_users").select("user_id")).data).toEqual([
      { user_id: user.id },
    ]);
  });

  it("a user who is no longer an Assessment user reads none", async () => {
    const user = await createUser();
    await seedAssessment(user.id);
    const { data, error } = await user.client.from("assessments").select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("is_assessment_user answers for the signed-in user", async () => {
    expect((await (await assessmentUser()).client.rpc("is_assessment_user")).data).toBe(true);
    expect((await (await createUser()).client.rpc("is_assessment_user")).data).toBe(false);
  });

  it("users cannot write rows directly", async () => {
    const user = await assessmentUser();
    const id = await seedAssessment(user.id, { status: "requested", hoursAgo: 0 });
    const insert = await user.client.from("assessments").insert({ user_id: user.id } as never);
    expect(insert.error).not.toBeNull();
    const update = await user.client
      .from("assessments")
      .update({ status: "done" } as never)
      .eq("id", id)
      .select();
    expect(update.error ?? update.data?.length === 0).toBeTruthy();
    const join = await (await createUser()).client
      .from("assessment_users")
      .insert({ user_id: user.id } as never);
    expect(join.error).not.toBeNull();
    expect(await statusOf(id)).toMatchObject({ status: "requested" });
  });

  it("goes with the account", async () => {
    const user = await assessmentUser();
    const id = await seedAssessment(user.id);
    await admin.auth.admin.deleteUser(user.id);
    expect(await asPostgres("select 1 from public.assessments where id = $1", [id])).toEqual([]);
    expect(
      await asPostgres("select 1 from public.assessment_users where user_id = $1", [user.id]),
    ).toEqual([]);
  });
});

describe("request_assessment", () => {
  it("files a request for an Assessment user", async () => {
    const user = await assessmentUser();
    const { data, error } = await request(user);
    expect(error).toBeNull();
    const rows = await user.client.from("assessments").select("id, status, requested_at");
    expect(rows.data).toEqual([
      { id: data, status: "requested", requested_at: expect.any(String) },
    ]);
  });

  it("refuses a user who is not an Assessment user", async () => {
    const user = await createUser();
    const { error } = await request(user);
    expect(error?.message).toBe("assessment_not_allowed");
    expect(
      await asPostgres("select 1 from public.assessments where user_id = $1", [user.id]),
    ).toEqual([]);
  });

  it("refuses the Demo, even when allowlisted", async () => {
    const demo = await assessmentUser();
    await admin.from("profiles").update({ is_demo: true }).eq("user_id", demo.id);
    const { error } = await request(demo);
    expect(error?.message).toBe("assessment_demo");
    expect((await demo.client.rpc("is_assessment_user")).data).toBe(false);
  });

  it("allows one open request at a time", async () => {
    const user = await assessmentUser();
    expect((await request(user)).error).toBeNull();
    expect((await request(user)).error?.message).toBe("assessment_open");
    await asPostgres(
      "update public.assessments set status = 'running', started_at = now() where user_id = $1",
      [user.id],
    );
    expect((await request(user)).error?.message).toBe("assessment_open");
  });

  it("fails an open request 15 minutes old, so Update works while the VM is down", async () => {
    const user = await assessmentUser();
    const waited = await seedAssessment(user.id, { status: "requested", hoursAgo: 0.26 });
    expect((await request(user)).error).toBeNull();
    expect(await statusOf(waited)).toEqual({ status: "failed", error: "timeout" });

    const other = await assessmentUser();
    const stuck = await seedAssessment(other.id, {
      status: "running",
      hoursAgo: 0.5,
      startedMinutesAgo: 16,
    });
    expect((await request(other)).error).toBeNull();
    expect(await statusOf(stuck)).toEqual({ status: "failed", error: "timeout" });
  });

  it("serialises parallel requests: only one wins", async () => {
    const user = await assessmentUser();
    const results = await Promise.all([request(user), request(user), request(user)]);
    expect(results.filter((r) => r.error === null)).toHaveLength(1);
    expect(results.filter((r) => r.error?.message === "assessment_open")).toHaveLength(2);
  });

  it("allows 5 requests in a rolling 24 h", async () => {
    const user = await assessmentUser();
    const done = { status: "done", report: {} };
    await seedAssessment(user.id, { ...done, hoursAgo: 25 });
    for (const hoursAgo of [20, 10, 5, 1]) await seedAssessment(user.id, { ...done, hoursAgo });
    expect((await request(user)).error).toBeNull();
    await asPostgres(
      "update public.assessments set status = 'done', report = '{}' where user_id = $1 and status = 'requested'",
      [user.id],
    );
    expect((await request(user)).error?.message).toBe("assessment_limit");
  });

  it("does not count requests that timed out before the worker started them", async () => {
    const user = await assessmentUser();
    for (const hoursAgo of [20, 10, 5, 1]) await seedAssessment(user.id, { hoursAgo });
    // Never started: the worker was down.
    await seedAssessment(user.id, { hoursAgo: 0.5 });
    await asPostgres(
      "update public.assessments set started_at = requested_at where user_id = $1 and requested_at < now() - interval '50 minutes'",
      [user.id],
    );
    expect((await request(user)).error).toBeNull();
  });

  it("is not callable signed out", async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(
      process.env.SUPABASE_TEST_URL as string,
      process.env.SUPABASE_TEST_PUBLISHABLE_KEY as string,
      { auth: { persistSession: false } },
    );
    expect((await anon.rpc("request_assessment")).error).not.toBeNull();
  });
});

describe("assessment.sync_users", () => {
  it("replaces the set with the accounts whose email is listed, in any case", async () => {
    const stays = await assessmentUser();
    const leaves = await assessmentUser();
    const joins = await createUser();
    const [{ n }] = (
      await worker.query("select assessment.sync_users($1) as n", [
        [stays.email.toUpperCase(), ` ${joins.email} `, "nobody@leetlog.test"],
      ])
    ).rows;
    expect(n).toBe(2);
    const rows = await asPostgres<{ user_id: string }>(
      "select user_id from public.assessment_users order by user_id",
    );
    expect(rows.map((r) => r.user_id).sort()).toEqual([stays.id, joins.id].sort());
    expect(rows.map((r) => r.user_id)).not.toContain(leaves.id);
  });

  it("never adds the Demo user", async () => {
    const demo = await createUser();
    await admin.from("profiles").update({ is_demo: true }).eq("user_id", demo.id);
    await worker.query("select assessment.sync_users($1)", [[demo.email]]);
    expect(
      await asPostgres("select 1 from public.assessment_users where user_id = $1", [demo.id]),
    ).toEqual([]);
  });

  it("refuses NULL, so a missing setting cannot wipe the set", async () => {
    const user = await assessmentUser();
    expect(await workerError("select assessment.sync_users(null)")).toMatch(
      /assessment_emails_missing/,
    );
    expect(
      await asPostgres("select 1 from public.assessment_users where user_id = $1", [user.id]),
    ).toHaveLength(1);
  });

  it("an empty list leaves no Assessment users", async () => {
    await assessmentUser();
    await worker.query("select assessment.sync_users($1)", [[]]);
    expect(await asPostgres("select 1 from public.assessment_users")).toEqual([]);
  });
});

describe("assessment.claim", () => {
  it("takes the oldest request, marks it running and returns its id and user", async () => {
    await emptyQueue();
    const newer = await assessmentUser();
    const older = await assessmentUser();
    const newerId = await seedAssessment(newer.id, { status: "requested", hoursAgo: 0.01 });
    const olderId = await seedAssessment(older.id, { status: "requested", hoursAgo: 0.1 });

    const first = (await worker.query("select * from assessment.claim()")).rows;
    expect(first).toEqual([{ id: olderId, user_id: older.id }]);
    const [running] = await asPostgres<{ status: string; started_at: Date | null }>(
      "select status, started_at from public.assessments where id = $1",
      [olderId],
    );
    expect(running.status).toBe("running");
    expect(running.started_at).not.toBeNull();

    expect((await worker.query("select * from assessment.claim()")).rows).toEqual([
      { id: newerId, user_id: newer.id },
    ]);
    expect((await worker.query("select * from assessment.claim()")).rows).toEqual([]);
  });

  it("fails requests and runs older than 15 minutes first", async () => {
    await emptyQueue();
    const user = await assessmentUser();
    const other = await assessmentUser();
    const staleRequest = await seedAssessment(user.id, { status: "requested", hoursAgo: 0.3 });
    const staleRun = await seedAssessment(other.id, {
      status: "running",
      hoursAgo: 0.5,
      startedMinutesAgo: 16,
    });
    expect((await worker.query("select * from assessment.claim()")).rows).toEqual([]);
    expect(await statusOf(staleRequest)).toEqual({ status: "failed", error: "timeout" });
    expect(await statusOf(staleRun)).toEqual({ status: "failed", error: "timeout" });
  });

  it("leaves a run younger than 15 minutes alone", async () => {
    await emptyQueue();
    const user = await assessmentUser();
    const run = await seedAssessment(user.id, {
      status: "running",
      hoursAgo: 0.4,
      startedMinutesAgo: 5,
    });
    await worker.query("select * from assessment.claim()");
    expect(await statusOf(run)).toEqual({ status: "running", error: null });
  });

  it("skips requests of users no longer on the allowlist", async () => {
    await emptyQueue();
    const user = await createUser();
    await seedAssessment(user.id, { status: "requested", hoursAgo: 0.01 });
    expect((await worker.query("select * from assessment.claim()")).rows).toEqual([]);
  });
});

describe("assessment.snapshot", () => {
  it("holds only that user's log, Reflections cut to 500 characters, and no emails or ids", async () => {
    const user = await assessmentUser();
    const other = await assessmentUser();
    const { data: topic } = await admin
      .from("topics")
      .insert({ user_id: user.id, name: "Test topic", position: 3 })
      .select("id")
      .single();
    const { data: problem } = await admin
      .from("problems")
      .insert({
        user_id: user.id,
        name: "Number of Islands",
        leetcode_number: 200,
        difficulty: "Medium",
        topic_id: topic?.id,
      })
      .select("id")
      .single();
    await admin.from("attempts").insert({
      user_id: user.id,
      problem_id: problem?.id as string,
      attempted_on: "2026-11-01",
      time_taken_min: 25,
      solved: "Yes",
      reflection: "r".repeat(700),
    });
    await admin.from("topics").insert({ user_id: other.id, name: "Secret topic of another user" });
    const id = await seedAssessment(user.id, { status: "running", hoursAgo: 0 });

    const [{ s }] = (await worker.query("select assessment.snapshot($1) as s", [id])).rows;
    expect(s.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.topics).toEqual(expect.arrayContaining([{ name: "Test topic", position: 3 }]));
    expect(s.problems).toContainEqual({
      name: "Number of Islands",
      leetcode_number: 200,
      topic: "Test topic",
      difficulty: "Medium",
    });
    expect(s.attempts).toEqual([
      {
        problem: "Number of Islands",
        date: "2026-11-01",
        minutes: 25,
        solved: "Yes",
        reflection: "r".repeat(500),
      },
    ]);
    expect(s.previous).toBeNull();
    expect(s.today >= "2026-11-01").toBe(true);
    const text = JSON.stringify(s);
    expect(text).not.toContain("Secret topic of another user");
    expect(text).not.toContain(user.email);
    expect(text).not.toContain(user.id);
    expect(text).not.toContain(problem?.id);
  });

  it("holds the previous done Assessment and when it finished", async () => {
    const user = await assessmentUser();
    await seedAssessment(user.id, {
      status: "done",
      hoursAgo: 48,
      report: { v: 1, summary: "old" },
    });
    await seedAssessment(user.id, {
      status: "done",
      hoursAgo: 30,
      report: { v: 1, summary: "latest" },
    });
    await seedAssessment(user.id, { status: "failed", hoursAgo: 20 });
    const id = await seedAssessment(user.id, { status: "running", hoursAgo: 0 });
    const [{ s }] = (await worker.query("select assessment.snapshot($1) as s", [id])).rows;
    expect(s.previous.report).toEqual({ v: 1, summary: "latest" });
    expect(s.previous.finished_at).toEqual(expect.any(String));
  });
});

describe("assessment.complete and assessment.fail", () => {
  it("complete stores the report and model of a running Assessment", async () => {
    const user = await assessmentUser();
    const id = await seedAssessment(user.id, { status: "running", hoursAgo: 0 });
    await worker.query("select assessment.complete($1, $2, $3)", [
      id,
      { v: 1, summary: "s" },
      "claude-test",
    ]);
    const { data } = await user.client
      .from("assessments")
      .select("status, report, model, finished_at")
      .eq("id", id)
      .single();
    expect(data).toMatchObject({
      status: "done",
      report: { v: 1, summary: "s" },
      model: "claude-test",
    });
    expect(data?.finished_at).not.toBeNull();
    expect(
      await workerError("select assessment.complete($1, $2, $3)", [id, { v: 1 }, "m"]),
    ).toMatch(/assessment_not_running/);
  });

  it("fail records the error of an open Assessment", async () => {
    const user = await assessmentUser();
    const id = await seedAssessment(user.id, { status: "running", hoursAgo: 0 });
    await worker.query("select assessment.fail($1, $2)", [id, "invalid output"]);
    expect(await statusOf(id)).toEqual({ status: "failed", error: "invalid output" });
    expect(await workerError("select assessment.fail($1, $2)", [id, "again"])).toMatch(
      /assessment_not_open/,
    );
  });
});

describe("the worker role and the API roles", () => {
  it("the worker cannot read or write tables, auth.users or the public functions", async () => {
    for (const statement of [
      "select 1 from public.assessments limit 1",
      "select 1 from public.assessment_users limit 1",
      "select 1 from public.attempts limit 1",
      "select 1 from auth.users limit 1",
      "insert into public.assessment_users (user_id) values (gen_random_uuid())",
    ]) {
      expect(await workerError(statement), statement).toMatch(/permission denied/);
    }
  });

  it("the worker may execute exactly the five functions in schema assessment", async () => {
    const rows = await asPostgres<{ name: string }>(`
      select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'assessment' and has_function_privilege('assessment_worker', p.oid, 'execute')
      order by 1`);
    expect(rows.map((r) => r.name)).toEqual([
      "claim",
      "complete",
      "fail",
      "snapshot",
      "sync_users",
    ]);
    const all = await asPostgres(
      "select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'assessment'",
    );
    expect(all).toHaveLength(5);
  });

  it("assessment_worker cannot log in by itself", async () => {
    expect(
      await asPostgres("select rolcanlogin from pg_roles where rolname = 'assessment_worker'"),
    ).toEqual([{ rolcanlogin: false }]);
  });

  it("anon and authenticated cannot use the schema or its functions", async () => {
    const rows = await asPostgres<{ role: string; usage: boolean; exec: boolean }>(`
      select r as role, has_schema_privilege(r, 'assessment', 'usage') as usage,
        exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'assessment' and has_function_privilege(r, p.oid, 'execute')) as exec
      from unnest(array['anon', 'authenticated']) r`);
    expect(rows).toEqual([
      { role: "anon", usage: false, exec: false },
      { role: "authenticated", usage: false, exec: false },
    ]);
    const user = await createUser();
    const client = user.client as unknown as SupabaseClient;
    expect((await client.schema("assessment").rpc("claim")).error).not.toBeNull();
  });
});
