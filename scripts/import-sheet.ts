/**
 * Imports the Google Sheet tracker export (File → Download → CSV).
 *
 *   pnpm import:sheet ~/Downloads/tracker.csv [--user you@example.com] [--dry-run]
 *
 * Same-name rows become one problem with several attempts. Re-running is safe:
 * attempts that already exist (same problem, date, time and result) are skipped.
 */
import { readFileSync } from "node:fs";
import { parseSheet } from "../src/lib/csv";
import { EXTRA_PROBLEMS, NEETCODE_150 } from "../src/lib/knowledge/neetcode150";
import { adminClient, argValue, describeTarget, resolveUser } from "./lib";

const path = process.argv.slice(2).find((arg) => !arg.startsWith("--") && arg !== argValue("user"));
if (!path) {
  console.error("Usage: pnpm import:sheet <file.csv> [--user email] [--dry-run]");
  process.exit(1);
}
const dryRun = process.argv.includes("--dry-run");

const { problems, warnings } = parseSheet(readFileSync(path, "utf8"));
for (const warning of warnings) console.warn(`! ${warning}`);
const attemptCount = problems.reduce((sum, problem) => sum + problem.attempts.length, 0);
console.log(`Parsed ${problems.length} problems with ${attemptCount} attempts.`);
if (dryRun) {
  for (const problem of problems) {
    console.log(
      `  ${problem.name} · ${problem.topic ?? "–"} · ${problem.difficulty ?? "–"} · ${problem.attempts.length} attempt(s)`,
    );
  }
  process.exit(0);
}

const supabase = adminClient();
const user = await resolveUser(supabase);
console.log(`Importing for ${user.email} (${describeTarget()})…`);

const catalogByName = new Map(
  [...NEETCODE_150, ...EXTRA_PROBLEMS].map((entry) => [entry.name.toLowerCase(), entry]),
);

const { data: topics, error: topicsError } = await supabase
  .from("topics")
  .select("id, name, position")
  .eq("user_id", user.id);
if (topicsError) throw topicsError;
const topicIds = new Map(topics.map((topic) => [topic.name.toLowerCase(), topic.id]));

async function topicId(name: string | null) {
  if (!name) return null;
  const existing = topicIds.get(name.toLowerCase());
  if (existing) return existing;
  const { data, error } = await supabase
    .from("topics")
    .insert({ user_id: user.id, name, hue: "gray", position: 100 + topicIds.size })
    .select("id")
    .single();
  if (error) throw error;
  topicIds.set(name.toLowerCase(), data.id);
  console.log(`  + topic ${name}`);
  return data.id;
}

let createdProblems = 0;
let createdAttempts = 0;
let skippedAttempts = 0;

for (const sheetProblem of problems) {
  const catalog = catalogByName.get(sheetProblem.name.toLowerCase());
  const { data: existing } = await supabase
    .from("problems")
    .select("id, topic_id, difficulty, solved_before, leetcode_number")
    .eq("user_id", user.id)
    .ilike("name", sheetProblem.name.replace(/[%_]/g, "\\$&"))
    .maybeSingle();

  let problemId = existing?.id;
  const fields = {
    topic_id: await topicId(sheetProblem.topic ?? catalog?.topic ?? null),
    difficulty: sheetProblem.difficulty ?? catalog?.difficulty ?? null,
    solved_before: sheetProblem.solvedBefore,
    leetcode_number: catalog?.number ?? null,
  };
  if (existing) {
    // Fill gaps only; never overwrite edits made in the app.
    const patch = Object.fromEntries(
      Object.entries(fields).filter(
        ([key, value]) => value !== null && existing[key as keyof typeof existing] === null,
      ),
    ) as Partial<typeof fields>;
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("problems").update(patch).eq("id", existing.id);
      if (error) throw error;
    }
  } else {
    const { data, error } = await supabase
      .from("problems")
      .insert({
        user_id: user.id,
        name: sheetProblem.name,
        ...fields,
        created_at: `${sheetProblem.attempts[0].date}T12:00:00Z`,
      })
      .select("id")
      .single();
    if (error) throw new Error(`${sheetProblem.name}: ${error.message}`);
    problemId = data.id;
    createdProblems++;
  }

  const { data: current } = await supabase
    .from("attempts")
    .select("attempted_on, time_taken_min, solved")
    .eq("problem_id", problemId as string);
  const seen = new Set(
    (current ?? []).map((row) => `${row.attempted_on}|${row.time_taken_min}|${row.solved}`),
  );

  for (const attempt of sheetProblem.attempts) {
    const key = `${attempt.date}|${attempt.timeTakenMin}|${attempt.solved}`;
    if (seen.has(key)) {
      skippedAttempts++;
      continue;
    }
    const { error } = await supabase.from("attempts").insert({
      user_id: user.id,
      problem_id: problemId as string,
      attempted_on: attempt.date,
      time_taken_min: attempt.timeTakenMin,
      redo_on: attempt.redoOn,
      review_on: attempt.reviewOn,
      solved: attempt.solved,
      reflection: attempt.reflection,
      // Keeps sheet order for same-day attempts.
      created_at: new Date(
        Date.parse(`${attempt.date}T12:00:00Z`) + attempt.row * 1000,
      ).toISOString(),
    });
    if (error) throw new Error(`${sheetProblem.name} (row ${attempt.row}): ${error.message}`);
    seen.add(key);
    createdAttempts++;
  }
}

console.log(
  `Done: ${createdProblems} new problems · ${createdAttempts} attempts imported · ${skippedAttempts} already present.`,
);
