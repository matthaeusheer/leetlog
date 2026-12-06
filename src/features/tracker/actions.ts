"use server";

import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import { isLimitError, LIMIT_ERROR } from "@/lib/billing/limit";
import type { Database } from "@/lib/database.types";
import { friendlyDbError } from "@/lib/limits";
import { isUuid } from "@/lib/links";
import { readableUser, requireWritableUser } from "@/lib/supabase/server";
import {
  type ActionResult,
  ATTEMPT_COLUMNS,
  type Attempt,
  PROBLEM_COLUMNS,
  type Problem,
  SUBMISSION_COLUMNS,
  type Submission,
} from "@/lib/types";
import { saveAttempt, saveProblemWithAttempt } from "./save-rows";

type ProblemPatch = Partial<
  Pick<
    Database["public"]["Tables"]["problems"]["Update"],
    "name" | "leetcode_number" | "url" | "topic_id" | "difficulty"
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

/** Saves a Draft attempt; can be repeated (see save-rows.ts). */
export async function createAttempt(attempt: Attempt): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const error = await saveAttempt(writable.supabase, attempt);
  return error ? fail(error) : { ok: true, data: null };
}

/** Saves a Draft attempt with its new Problem; can be repeated (see save-rows.ts). */
export async function createProblemWithAttempt(
  problem: Problem,
  attempt: Attempt,
): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  if (!problem.name.trim()) return { ok: false, error: "Name is required." };
  const error = await saveProblemWithAttempt(writable.supabase, problem, attempt);
  if (!error) return { ok: true, data: null };
  const failed = fail(error);
  return error.orphan && !failed.ok ? { ...failed, uncertain: true } : failed;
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

/**
 * An Attempt's Submissions, oldest first, for its Attempt view: loaded when the view opens, not
 * with the Tracker (their code is large). Reads only; the Demo's too.
 */
export async function getSubmissions(attemptId: string): Promise<ActionResult<Submission[]>> {
  const viewer = await readableUser();
  if (!viewer) return { ok: false, error: SIGNED_OUT_MESSAGE };
  if (!isUuid(attemptId)) return { ok: false, error: "Unknown attempt." };
  const { data, error } = await viewer.supabase
    .from("submissions")
    .select(SUBMISSION_COLUMNS)
    .eq("attempt_id", attemptId)
    .order("submitted_at");
  return error ? fail(error) : { ok: true, data };
}
