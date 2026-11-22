"use server";

import { isLimitError, LIMIT_ERROR } from "@/lib/billing/limit";
import type { Database } from "@/lib/database.types";
import type { Difficulty } from "@/lib/enums";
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

export async function createAttempt(
  problemId: string,
  attemptedOn: string,
  id?: string,
): Promise<ActionResult<Attempt>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { data, error } = await supabase
    .from("attempts")
    .insert({ id, problem_id: problemId, attempted_on: attemptedOn })
    .select(ATTEMPT_COLUMNS)
    .single();
  return error ? fail(error) : { ok: true, data };
}

/**
 * Creates a problem and its first attempt. `catalog` fills in the LeetCode
 * number, difficulty, URL and NeetCode topic when picked from the catalog;
 * without it the problem is a custom one.
 */
export async function createProblemWithAttempt(input: {
  problemId: string;
  attemptId: string;
  name: string;
  attemptedOn: string;
  catalog?: { number: number; difficulty: Difficulty; url: string; topic: string | null };
}): Promise<ActionResult<{ problem: Problem; attempt: Attempt }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Name is required." };
  let topicId: string | null = null;
  if (input.catalog?.topic) {
    const { data } = await supabase
      .from("topics")
      .select("id")
      .eq("name", input.catalog.topic)
      .maybeSingle();
    topicId = data?.id ?? null;
  }
  const { data: problem, error } = await supabase
    .from("problems")
    .insert({
      id: input.problemId,
      name,
      leetcode_number: input.catalog?.number ?? null,
      difficulty: input.catalog?.difficulty ?? null,
      url: input.catalog?.url ?? null,
      topic_id: topicId,
    })
    .select(PROBLEM_COLUMNS)
    .single();
  if (error) return fail(error);
  const { data: attempt, error: attemptError } = await supabase
    .from("attempts")
    .insert({ id: input.attemptId, problem_id: problem.id, attempted_on: input.attemptedOn })
    .select(ATTEMPT_COLUMNS)
    .single();
  if (attemptError) return fail(attemptError);
  return { ok: true, data: { problem, attempt } };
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
