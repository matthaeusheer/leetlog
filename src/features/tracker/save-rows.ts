import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { Attempt, Problem } from "@/lib/types";

type Client = SupabaseClient<Database>;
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
