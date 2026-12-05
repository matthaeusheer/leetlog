import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { Attempt, Problem } from "@/lib/types";

type Client = SupabaseClient<Database>;
type Submission = Database["public"]["Tables"]["submissions"]["Row"];
/** A Submission as it is inserted: user_id and created_at are the database's. */
type SubmissionRow = Omit<Submission, "user_id" | "created_at">;
type DbError = { message: string; code?: string; hint?: string | null };
/** `orphan`: a new Problem was saved without its attempt and could not be removed again. */
export type SaveError = DbError & { orphan?: boolean };

/** The values a row is saved with: only what a user can enter, whatever the caller sent. */
function attemptRow(attempt: Attempt) {
  return {
    id: attempt.id,
    problem_id: attempt.problem_id,
    attempted_on: attempt.attempted_on,
    time_taken_min: attempt.time_taken_min,
    redo_on: attempt.redo_on,
    review_on: attempt.review_on,
    solved: attempt.solved,
    reflection: attempt.reflection,
  };
}

function problemRow(problem: Problem) {
  return {
    id: problem.id,
    name: problem.name.trim(),
    leetcode_number: problem.leetcode_number,
    url: problem.url,
    topic_id: problem.topic_id,
    difficulty: problem.difficulty,
    solved_before: problem.solved_before,
  };
}

/**
 * Saves a Draft attempt with everything entered so far (docs/adr/0008). Can be repeated: when an
 * earlier try was saved but its answer was lost, the row is there under this id and is updated.
 * Only a row of the caller's own can be (RLS); for any other refusal the update finds nothing and
 * the insert's error stands.
 */
export async function saveAttempt(client: Client, attempt: Attempt): Promise<DbError | null> {
  const row = attemptRow(attempt);
  const { error } = await client.from("attempts").insert(row);
  if (!error) return null;
  const { data } = await client.from("attempts").update(row).eq("id", row.id).select("id");
  return data?.length ? null : error;
}

/** The Submission's values, whatever else the caller's object holds (user_id is the database's). */
function submissionRow(row: SubmissionRow) {
  return {
    id: row.id,
    attempt_id: row.attempt_id,
    submitted_at: row.submitted_at,
    site: row.site,
    external_id: row.external_id,
    status: row.status,
    language: row.language,
    code: row.code,
    runtime_ms: row.runtime_ms,
    memory_kb: row.memory_kb,
    runtime_percentile: row.runtime_percentile,
    memory_percentile: row.memory_percentile,
    passed_tests: row.passed_tests,
    total_tests: row.total_tests,
    failed_input: row.failed_input,
    actual_output: row.actual_output,
    expected_output: row.expected_output,
    error_message: row.error_message,
  };
}

/**
 * Inserts Submissions (ADR 0021). An id that is stored already is skipped, never changed:
 * Submissions are not edited (no update grant). A LeetCode id stored already fails on its key.
 */
export async function insertSubmissions(
  client: Client,
  rows: SubmissionRow[],
): Promise<DbError | null> {
  const { error } = await client
    .from("submissions")
    .upsert(rows.map(submissionRow), { onConflict: "id", ignoreDuplicates: true });
  return error;
}

/** The user's stored Submissions with one of these ids, or one of these LeetCode ids. */
export async function storedSubmissions(
  client: Client,
  ids: string[],
  externalIds: string[],
): Promise<Pick<Submission, "id" | "site" | "external_id">[]> {
  const columns = "id, site, external_id";
  const [byId, byExternal] = await Promise.all([
    ids.length ? client.from("submissions").select(columns).in("id", ids) : null,
    externalIds.length
      ? client.from("submissions").select(columns).in("external_id", externalIds)
      : null,
  ]);
  for (const result of [byId, byExternal]) if (result?.error) throw result.error;
  return [...(byId?.data ?? []), ...(byExternal?.data ?? [])];
}

/**
 * Like saveAttempt, together with its new Problem; a Problem is not left behind alone. Two
 * statements, not one transaction: if the attempt is refused and removing the Problem fails too,
 * the Problem stays (counting toward the Free limit) and the error says so (`orphan`); trying again
 * completes it, deleting the row removes it (ADR 0008).
 */
export async function saveProblemWithAttempt(
  client: Client,
  problem: Problem,
  attempt: Attempt,
): Promise<SaveError | null> {
  const row = problemRow(problem);
  const { error } = await client.from("problems").insert(row);
  if (error) {
    // Not only a duplicate id: the Problem limit refuses a repeated insert of the last free place.
    const { data } = await client.from("problems").update(row).eq("id", row.id).select("id");
    if (!data?.length) return error;
  }
  const attemptError = await saveAttempt(client, attempt);
  if (!attemptError || error) return attemptError;
  const removed = await client.from("problems").delete().eq("id", row.id).select("id");
  return removed.error || !removed.data?.length ? { ...attemptError, orphan: true } : attemptError;
}
