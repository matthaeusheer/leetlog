/**
 * A larger-than-realistic account for performance checks: a Lifetime user with
 * many problems, attempts spread over two years, templates, patterns and links.
 * Re-running replaces the user's data. Local Supabase only (see `describeTarget`).
 *
 *   pnpm seed:perf [--problems 600] [--attempts 6000]
 *
 * Signs in with `perf@leetlog.test` / `leetlog-dev-password`.
 */
import { DEV_PASSWORD } from "../src/lib/dev-personas";
import { adminClient, argValue, describeTarget } from "./lib";

const EMAIL = "perf@leetlog.test";
const problemCount = Number(argValue("problems") ?? 600);
const attemptCount = Number(argValue("attempts") ?? 6000);
const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
const SOLVED = ["Yes", "Yes", "With hints", "With solutions", "No"] as const;

const supabase = adminClient();
if (describeTarget() !== "local stack")
  throw new Error("seed:perf only runs against the local stack.");
console.log(`Seeding the perf user ${EMAIL}…`);

// Replace the user: deleting it cascades every row.
for (let page = 1; ; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  const existing = data.users.find((user) => user.email === EMAIL);
  if (existing) await supabase.auth.admin.deleteUser(existing.id);
  if (existing || data.users.length < 200) break;
}
const created = await supabase.auth.admin.createUser({
  email: EMAIL,
  password: DEV_PASSWORD,
  email_confirm: true,
});
if (created.error) throw created.error;
const userId = created.data.user.id;
const profile = await supabase.from("profiles").update({ plan: "lifetime" }).eq("user_id", userId);
if (profile.error) throw profile.error;

const chunks = <T>(rows: T[], size = 500) =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
    rows.slice(i * size, (i + 1) * size),
  );
const pick = <T>(items: readonly T[], i: number) => items[i % items.length] as T;
const day = (offset: number) =>
  new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

// New accounts already get starter topics from a signup trigger; use whatever exists.
const topics = await supabase.from("topics").select("id").eq("user_id", userId);
if (topics.error) throw topics.error;
if (topics.data.length === 0) throw new Error("The new user has no topics.");

const problems: { id: string }[] = [];
for (const rows of chunks(
  Array.from({ length: problemCount }, (_, i) => ({
    user_id: userId,
    name: `Perf problem ${i + 1}`,
    leetcode_number: i + 1,
    difficulty: pick(DIFFICULTIES, i),
    topic_id: pick(topics.data, i * 7).id,
    catalog_position: i < 150 ? i + 1 : null,
  })),
)) {
  const { data, error } = await supabase.from("problems").insert(rows).select("id");
  if (error) throw error;
  problems.push(...data);
}

for (const rows of chunks(
  Array.from({ length: attemptCount }, (_, i) => ({
    user_id: userId,
    problem_id: pick(problems, i * 13).id,
    attempted_on: day((i * 7) % 700),
    time_taken_min: 5 + ((i * 11) % 55),
    solved: pick(SOLVED, i),
    redo_on: i % 5 === 0 ? day(((i * 3) % 40) - 10) : null,
    reflection: `Attempt ${i + 1}: notes about the approach and what went wrong.`,
  })),
  1000,
)) {
  const { error } = await supabase.from("attempts").insert(rows);
  if (error) throw error;
}

const templates = await supabase
  .from("templates")
  .insert(
    Array.from({ length: 40 }, (_, i) => ({
      user_id: userId,
      name: `Perf template ${i + 1}`,
      topic_id: pick(topics.data, i).id,
    })),
  )
  .select("id");
if (templates.error) throw templates.error;
const patterns = await supabase
  .from("patterns")
  .insert(
    Array.from({ length: 40 }, (_, i) => ({
      user_id: userId,
      title: `Perf pattern ${i + 1}`,
      rule: "Rule text",
    })),
  )
  .select("id");
if (patterns.error) throw patterns.error;

const links = [
  ...problems.slice(0, 400).map((problem, i) => ({
    user_id: userId,
    a_kind: "problem" as const,
    a_id: problem.id,
    b_kind: "template" as const,
    b_id: pick(templates.data, i).id,
  })),
  ...problems.slice(0, 400).map((problem, i) => ({
    user_id: userId,
    a_kind: "problem" as const,
    a_id: problem.id,
    b_kind: "pattern" as const,
    b_id: pick(patterns.data, i * 3).id,
  })),
];
for (const rows of chunks(links)) {
  const { error } = await supabase.from("links").insert(rows);
  if (error) throw error;
}
console.log(
  `Done: ${problemCount} problems · ${attemptCount} attempts · 40 templates · 40 patterns · ${links.length} links.`,
);
