import type { GeneratedLog } from "./generate";

const text = (value: string | null) =>
  value === null ? "null::text" : `'${value.replaceAll("'", "''")}'`;
const int = (value: number | null) => (value === null ? "null::int" : String(value));

/**
 * SQL that inserts a generated log for the user in the plpgsql variable `uid`.
 * Dates are `current_date - n`, so the log is as fresh as the day it is applied.
 */
export function renderLogSql(log: GeneratedLog, indent = "  "): string {
  const problemRows = log.problems.map(
    (p) =>
      `${indent}    (${text(p.name)}, ${int(p.leetcodeNumber)}, ${text(p.url)}, '${p.difficulty}', ${text(p.topic)}, ${p.solvedBefore}, ${p.createdAgo})`,
  );
  const attemptRows = log.attempts.map(
    (a) =>
      `${indent}    (${text(a.problem)}, ${a.ago}, ${a.minutes}, '${a.solved}', ${int(a.redoIn)}, ${text(a.reflection)})`,
  );
  const lines = [
    `${indent}-- Problems (generated)`,
    `${indent}insert into public.problems`,
    `${indent}  (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)`,
    `${indent}select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,`,
    `${indent}       (current_date - v.created)::timestamptz + interval '12 hours',`,
    `${indent}       (current_date - v.created)::timestamptz + interval '12 hours'`,
    `${indent}from (values`,
    problemRows.join(",\n"),
    `${indent}) as v (name, num, url, diff, topic, before, created)`,
    `${indent}join public.topics t on t.user_id = uid and t.name = v.topic;`,
  ];
  if (log.attempts.length > 0) {
    lines.push(
      "",
      `${indent}-- Attempts (generated): problem, days ago, minutes, outcome, redo in N days, reflection`,
      `${indent}insert into public.attempts`,
      `${indent}  (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on, reflection, created_at, updated_at)`,
      `${indent}select uid, p.id, current_date - v.ago, v.minutes, v.solved::public.solve_status,`,
      `${indent}       current_date + v.redo, v.reflection,`,
      `${indent}       (current_date - v.ago)::timestamptz + interval '12 hours',`,
      `${indent}       (current_date - v.ago)::timestamptz + interval '12 hours'`,
      `${indent}from (values`,
      attemptRows.join(",\n"),
      `${indent}) as v (name, ago, minutes, solved, redo, reflection)`,
      `${indent}join public.problems p on p.user_id = uid and p.name = v.name;`,
    );
  }
  return lines.join("\n");
}

const marker = (kind: "BEGIN" | "END", name: string) =>
  `-- ${kind} GENERATED ${name} (pnpm seed:generate; do not edit by hand)`;

/** Replaces the text between a block's markers; throws if the markers are missing. */
export function replaceBlock(file: string, name: string, body: string): string {
  const begin = marker("BEGIN", name);
  const end = marker("END", name);
  const start = file.indexOf(begin);
  const stop = file.indexOf(end);
  if (start === -1 || stop === -1 || stop < start) {
    throw new Error(`Missing generated block markers for "${name}"`);
  }
  return `${file.slice(0, start)}${begin}\n${body}\n${file.slice(stop)}`;
}
