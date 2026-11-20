/**
 * Imports the Google Sheet tracker export (File → Download → CSV).
 *
 *   pnpm import:sheet ~/Downloads/tracker.csv [--user you@example.com] [--dry-run]
 *
 * Same-name rows become one problem with several attempts. Re-running is safe:
 * attempts that already exist (same problem, date, time and result) are skipped.
 */
import { readFileSync } from "node:fs";
import catalogData from "../src/data/leetcode-problems.json" with { type: "json" };
import { parseSheet } from "../src/lib/csv";
import { closestTitle } from "../src/lib/fuzzy";
import { catalogProblem } from "../src/lib/knowledge/neetcode150";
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

type CatalogEntry = {
  number: number;
  title: string;
  url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string | null;
};
const DIFFICULTY = { E: "Easy", M: "Medium", H: "Hard" } as const;
const catalog: CatalogEntry[] = (
  catalogData as { n: number; t: string; s: string; d: "E" | "M" | "H" }[]
).map((entry) => ({
  number: entry.n,
  title: entry.t,
  url: `https://leetcode.com/problems/${entry.s}/`,
  difficulty: DIFFICULTY[entry.d],
  topic: catalogProblem(entry.n)?.topic ?? null,
}));
const byTitle = new Map(catalog.map((entry) => [entry.title.toLowerCase(), entry]));
const byNumber = new Map(catalog.map((entry) => [entry.number, entry]));
// NeetCode's site renames some problems.
const NEETCODE_ALIASES: Record<string, number> = {
  "two integer sum": 1,
  "two integer sum ii": 167,
};

/** Exact title → NeetCode alias → close title (typos, ≤ 2 edits). */
function resolve(name: string): CatalogEntry | null {
  const key = name.toLowerCase();
  const alias = NEETCODE_ALIASES[key];
  if (byTitle.has(key)) return byTitle.get(key) ?? null;
  if (alias && byNumber.has(alias)) return byNumber.get(alias) ?? null;
  return name.length >= 8 ? closestTitle(name, catalog) : null;
}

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
    .insert({ user_id: user.id, name, hue: null, position: 100 + topicIds.size })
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
  const match = resolve(sheetProblem.name);
  const name = match?.title ?? sheetProblem.name;
  if (match && match.title !== sheetProblem.name) {
    console.log(`  “${sheetProblem.name}” → ${match.number}. ${match.title}`);
  }
  const columns = "id, topic_id, difficulty, solved_before, leetcode_number, url";
  const byNumberRow = match
    ? (
        await supabase
          .from("problems")
          .select(columns)
          .eq("user_id", user.id)
          .eq("leetcode_number", match.number)
          .maybeSingle()
      ).data
    : null;
  const existing =
    byNumberRow ??
    (
      await supabase
        .from("problems")
        .select(columns)
        .eq("user_id", user.id)
        .ilike("name", name.replace(/[%_]/g, "\\$&"))
        .maybeSingle()
    ).data;

  let problemId = existing?.id;
  const fields = {
    topic_id: await topicId(sheetProblem.topic ?? match?.topic ?? null),
    difficulty: sheetProblem.difficulty ?? match?.difficulty ?? null,
    solved_before: sheetProblem.solvedBefore,
    leetcode_number: match?.number ?? null,
    url: match?.url ?? null,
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
        name,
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
