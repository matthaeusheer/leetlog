/**
 * Submissions as the Extension sends them (ADR 0021, docs/specs/attempt-submissions-grill.md):
 * with an Attempt in `POST /api/extension/attempts`, or appended to one in
 * `POST /api/extension/submissions`. Shared with the Extension (extension/src).
 */
import {
  type Fields,
  Invalid,
  isDay,
  limit,
  nullable,
  object,
  oneOf,
  type Parsed,
  parse,
  text,
  uuid,
  wholeNumber,
} from "./fields";
import { PROBLEM_SITES, type ProblemSite } from "./problem-facts";

export const SUBMISSION_STATUSES = [
  "accepted",
  "wrong_answer",
  "time_limit_exceeded",
  "memory_limit_exceeded",
  "output_limit_exceeded",
  "runtime_error",
  "compile_error",
  "other",
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/** The database holds at most this many per Attempt (20261231000000_submissions.sql). */
export const MAX_SUBMISSIONS_PER_ATTEMPT = 50;

/**
 * One judged submit (never Run code). Optional values may be left out or null. Code longer than
 * `submissions.code` (src/lib/limits.ts) is stored as null; a failing test or error longer than
 * its limit is cut to it.
 */
export type SubmissionInput = {
  /** The client's id: sending it again never stores a second row. */
  id: string;
  /** ISO 8601 with a zone; stored in UTC. */
  submitted_at: string;
  site: ProblemSite;
  /** LeetCode's submission id, as text; stored once per user and site. */
  external_id: string | null;
  status: SubmissionStatus;
  language: string | null;
  code: string | null;
  runtime_ms: number | null;
  memory_kb: number | null;
  /** "Beats N%", 0 to 100. */
  runtime_percentile: number | null;
  memory_percentile: number | null;
  passed_tests: number | null;
  total_tests: number | null;
  failed_input: string | null;
  actual_output: string | null;
  expected_output: string | null;
  /** A compile or runtime error. */
  error_message: string | null;
};

/** The body of `POST /api/extension/submissions`: appends to an Attempt of the user. */
export type SubmissionsRequest = {
  attempt_id: string;
  submissions: SubmissionInput[];
};

/** The answer of `POST /api/extension/submissions`. */
export type AppendedSubmissions = { attemptId: string };

/** Postgres `int`. */
const MAX_INT = 2_147_483_647;
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/i;

/** A value left out reads as null. */
function optional<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === undefined ? null : nullable(value, read);
}

function timestamp(value: unknown, path: string): string {
  const match = typeof value === "string" ? TIMESTAMP.exec(value) : null;
  const time = match ? new Date(value as string) : null;
  if (!match || !isDay(match[1] as string) || !time || Number.isNaN(time.getTime())) {
    throw new Invalid(`${path} must be a time (ISO 8601 with a zone)`);
  }
  return time.toISOString();
}

function count(value: unknown, path: string): number {
  const valid = wholeNumber(value, 0, MAX_INT);
  if (valid === undefined) throw new Invalid(`${path} must be a whole number from 0`);
  return valid;
}

function percentile(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new Invalid(`${path} must be a number from 0 to 100`);
  }
  return value;
}

/** Text truncated to its column's limit, never inside a character (an emoji is two UTF-16 units). */
function truncatedText(value: unknown, path: string, column: string): string {
  if (typeof value !== "string") throw new Invalid(`${path} must be text`);
  const kept = value.slice(0, limit(column));
  return /[\uD800-\uDBFF]$/.test(kept) ? kept.slice(0, -1) : kept;
}

/** One Submission, read field by field (shared with the history import). */
export function readSubmission(value: unknown, path: string): SubmissionInput {
  const raw: Fields = object(value, path);
  const at = (field: string) => `${path}.${field}`;
  const output = (field: string) =>
    optional(raw[field], (v) => truncatedText(v, at(field), `submissions.${field}`));
  const passed = optional(raw.passed_tests, (v) => count(v, at("passed_tests")));
  const total = optional(raw.total_tests, (v) => count(v, at("total_tests")));
  if (passed !== null && total !== null && passed > total) {
    throw new Invalid(`${at("passed_tests")} must be at most total_tests`);
  }
  return {
    id: uuid(raw.id, at("id")),
    submitted_at: timestamp(raw.submitted_at, at("submitted_at")),
    site: oneOf(raw.site, PROBLEM_SITES, at("site")),
    external_id: optional(raw.external_id, (v) =>
      text(v, at("external_id"), limit("submissions.external_id"), { required: true }),
    ),
    status: oneOf(raw.status, SUBMISSION_STATUSES, at("status")),
    language: optional(raw.language, (v) => text(v, at("language"), limit("submissions.language"))),
    code: optional(raw.code, (v) => {
      if (typeof v !== "string") throw new Invalid(`${at("code")} must be text`);
      return v.length > limit("submissions.code") ? null : v;
    }),
    runtime_ms: optional(raw.runtime_ms, (v) => count(v, at("runtime_ms"))),
    memory_kb: optional(raw.memory_kb, (v) => count(v, at("memory_kb"))),
    runtime_percentile: optional(raw.runtime_percentile, (v) =>
      percentile(v, at("runtime_percentile")),
    ),
    memory_percentile: optional(raw.memory_percentile, (v) =>
      percentile(v, at("memory_percentile")),
    ),
    passed_tests: passed,
    total_tests: total,
    failed_input: output("failed_input"),
    actual_output: output("actual_output"),
    expected_output: output("expected_output"),
    error_message: output("error_message"),
  };
}

/** A list of 0 (or `min`) to 50 Submissions, each id once. */
export function readSubmissions(
  value: unknown,
  path: string,
  { min }: { min: number },
): SubmissionInput[] {
  if (!Array.isArray(value)) throw new Invalid(`${path} must be a list`);
  if (value.length < min || value.length > MAX_SUBMISSIONS_PER_ATTEMPT) {
    throw new Invalid(`${path} must hold ${min} to ${MAX_SUBMISSIONS_PER_ATTEMPT} Submissions`);
  }
  const submissions = value.map((item, i) => readSubmission(item, `${path}[${i}]`));
  const ids = new Set(submissions.map((s) => s.id));
  if (ids.size !== submissions.length) throw new Invalid(`${path} must not repeat an id`);
  return submissions;
}

/** Reads the body of `POST /api/extension/submissions`, as strictly as the attempt request. */
export function parseSubmissionsRequest(input: unknown): Parsed<SubmissionsRequest> {
  return parse(() => {
    const raw = object(input, "body");
    return {
      attempt_id: uuid(raw.attempt_id, "attempt_id"),
      submissions: readSubmissions(raw.submissions, "submissions", { min: 1 }),
    };
  });
}
