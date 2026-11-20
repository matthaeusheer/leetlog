"use server";

import type { Database } from "@/lib/database.types";
import { requireUser } from "@/lib/supabase/server";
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

function fail(error: { message: string; code?: string } | null): ActionResult<never> {
  if (error?.code === "23505")
    return { ok: false, error: "A problem with that name already exists." };
  return { ok: false, error: error?.message ?? "Unknown error" };
}

export async function updateProblem(
  id: string,
  patch: ProblemPatch,
): Promise<ActionResult<Problem>> {
  const { supabase } = await requireUser();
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
  const { supabase } = await requireUser();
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
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("attempts")
    .insert({ id, problem_id: problemId, attempted_on: attemptedOn })
    .select(ATTEMPT_COLUMNS)
    .single();
  return error ? fail(error) : { ok: true, data };
}

/** Creates a new problem and its first attempt. */
export async function createProblemWithAttempt(input: {
  problemId: string;
  attemptId: string;
  name: string;
  attemptedOn: string;
}): Promise<ActionResult<{ problem: Problem; attempt: Attempt }>> {
  const { supabase } = await requireUser();
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Name is required." };
  const numberMatch = /\((\d+)\)\s*$/.exec(name) ?? /^(\d+)\.\s/.exec(name);
  const { data: problem, error } = await supabase
    .from("problems")
    .insert({
      id: input.problemId,
      name,
      leetcode_number: numberMatch ? Number(numberMatch[1]) : null,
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
  const { supabase } = await requireUser();
  const { error } = await supabase.from("attempts").delete().eq("id", id);
  return error ? fail(error) : { ok: true, data: null };
}

export async function deleteProblem(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("problems").delete().eq("id", id);
  return error ? fail(error) : { ok: true, data: null };
}
