"use server";

import { isLimitError, LIMIT_ERROR } from "@/lib/billing/limit";
import type { Database } from "@/lib/database.types";
import { friendlyDbError } from "@/lib/limits";
import { requireWritableUser } from "@/lib/supabase/server";
import {
  type ActionResult,
  ATTEMPT_COLUMNS,
  type Attempt,
  PROBLEM_COLUMNS,
  type Problem,
} from "@/lib/types";

type ProblemPatch = Partial<
  Pick<
    Database["public"]["Tables"]["problems"]["Update"],
    "name" | "leetcode_number" | "url" | "topic_id" | "difficulty" | "solved_before"
  >
>;
type AttemptPatch = Partial<
  Pick<
    Database["public"]["Tables"]["attempts"]["Update"],
    "attempted_on" | "time_taken_min" | "redo_on" | "review_on" | "solved" | "reflection"
  >
>;

function fail(
  error: { message: string; code?: string; hint?: string | null } | null,
): ActionResult<never> {
  // Safety net: the database refused a new Problem over the Free limit. The client
  // recognises this exact text and shows the limit explanation instead of a toast.
  if (isLimitError(error)) return { ok: false, error: LIMIT_ERROR };
  if (error?.code === "23505")
    return { ok: false, error: "A problem with that name already exists." };
  return { ok: false, error: error ? friendlyDbError(error) : "Unknown error" };
}

export async function updateProblem(
  id: string,
  patch: ProblemPatch,
): Promise<ActionResult<Problem>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { data, error } = await supabase
    .from("problems")
    .update(patch)
    .eq("id", id)
    .select(PROBLEM_COLUMNS)
    .single();
  return error ? fail(error) : { ok: true, data };
}

export async function updateAttempt(
  id: string,
  patch: AttemptPatch,
): Promise<ActionResult<Attempt>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { data, error } = await supabase
    .from("attempts")
    .update(patch)
    .eq("id", id)
    .select(ATTEMPT_COLUMNS)
    .single();
  return error ? fail(error) : { ok: true, data };
}

/** The values a row is inserted with: only what a user can enter, whatever the caller sent. */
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

/** Saves a Draft attempt with everything entered so far (docs/adr/0008). */
export async function createAttempt(attempt: Attempt): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { error } = await writable.supabase.from("attempts").insert(attemptRow(attempt));
  return error ? fail(error) : { ok: true, data: null };
}

/** Saves a Draft attempt together with its new Problem; neither is left behind alone. */
export async function createProblemWithAttempt(
  problem: Problem,
  attempt: Attempt,
): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const name = problem.name.trim();
  if (!name) return { ok: false, error: "Name is required." };
  const { error } = await supabase.from("problems").insert({
    id: problem.id,
    name,
    leetcode_number: problem.leetcode_number,
    url: problem.url,
    topic_id: problem.topic_id,
    difficulty: problem.difficulty,
    solved_before: problem.solved_before,
  });
  if (error) return fail(error);
  const { error: attemptError } = await supabase.from("attempts").insert(attemptRow(attempt));
  if (attemptError) {
    await supabase.from("problems").delete().eq("id", problem.id);
    return fail(attemptError);
  }
  return { ok: true, data: null };
}

export async function deleteAttempt(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("attempts").delete().eq("id", id);
  return error ? fail(error) : { ok: true, data: null };
}

export async function deleteProblem(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("problems").delete().eq("id", id);
  return error ? fail(error) : { ok: true, data: null };
}
