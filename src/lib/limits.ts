/**
 * Maximum lengths of user-written text, enforced by check constraints in
 * supabase/migrations/20261126000001_text_limits.sql and, for Submissions,
 * 20261231000000_submissions.sql (the database is the authority; limits.test.ts
 * fails if this list and the migrations drift).
 */
export const COLUMN_LIMITS: Record<string, number> = {
  "topics.name": 200,
  "problems.name": 200,
  "problems.url": 2048,
  "attempts.reflection": 20000,
  "templates.name": 200,
  "templates.signals": 20000,
  "templates.data_structures": 20000,
  "templates.time_complexity": 20000,
  "templates.space_complexity": 20000,
  "templates.variations": 20000,
  "templates.pitfalls": 20000,
  "code_examples.title": 200,
  "code_examples.language": 100,
  "code_examples.code": 100000,
  "patterns.title": 200,
  "patterns.section": 200,
  "patterns.rule": 20000,
  "patterns.why": 20000,
  "patterns.example": 20000,
  "patterns.trap": 20000,
  "submissions.external_id": 100,
  "submissions.language": 50,
  "submissions.code": 65536,
  "submissions.failed_input": 8000,
  "submissions.actual_output": 8000,
  "submissions.expected_output": 8000,
  "submissions.error_message": 8000,
};

export const TOO_LONG_ERROR = "That text is too long. Please shorten it and try again.";
export const HTTP_URL_ERROR = "Use a web address that starts with https://.";

/**
 * Message for a failed database write. A check-constraint violation (23514)
 * becomes a friendly "too long" (or, for `problems_url_http`, "use a web address");
 * anything else keeps the database's message.
 */
export function friendlyDbError(error: { message: string; code?: string }): string {
  if (error.code !== "23514") return error.message;
  return error.message.includes("problems_url_http") ? HTTP_URL_ERROR : TOO_LONG_ERROR;
}
