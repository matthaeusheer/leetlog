import type { Database } from "./database.types";
import type { Tint } from "./tints";

type Tables = Database["public"]["Tables"];
type Row<T extends keyof Tables> = Omit<Tables[T]["Row"], "fts" | "user_id">;

export type Topic = Omit<Row<"topics">, "hue"> & { hue: Tint };
/** `solved_before` is unused; dropped once no deployed version reads it (ADR 0012, #429). */
export type Problem = Omit<Row<"problems">, "solved_before">;
export type Attempt = Row<"attempts">;
export type Template = Row<"templates">;
export type CodeExample = Row<"code_examples">;
export type Pattern = Row<"patterns">;
export type Link = Row<"links">;
/** As the Attempt view reads it (GLOSSARY.md, Submission). */
export type Submission = Omit<Row<"submissions">, "created_at" | "external_id" | "site">;
export type EntityKind = Database["public"]["Enums"]["entity_kind"];

export const PROBLEM_COLUMNS =
  "id, name, leetcode_number, url, topic_id, difficulty, catalog_position, created_at, updated_at";
export const ATTEMPT_COLUMNS =
  "id, problem_id, attempted_on, time_taken_min, redo_on, review_on, solved, reflection, created_at, updated_at";
export const SUBMISSION_COLUMNS =
  "id, attempt_id, submitted_at, status, language, code, runtime_ms, memory_kb, runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output, expected_output, error_message";
export const TOPIC_COLUMNS = "id, name, hue, position, created_at";

export type ActionResult<T = null> =
  | { ok: true; data: T }
  /** `uncertain`: the server may have kept part of the write. */
  | { ok: false; error: string; uncertain?: boolean };

export function leetcodeUrl(problem: Pick<Problem, "url" | "name">): string {
  if (problem.url) return problem.url;
  const slug = problem.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `https://leetcode.com/problems/${slug}/`;
}
