"use server";

import { revalidatePath } from "next/cache";
import { checkInterviewGoal } from "@/lib/assessment/goal";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

/** The database's refusals (`raise exception 'assessment_...'`), as the person can act on them. */
const MESSAGES: Record<string, string> = {
  assessment_not_allowed: "Assessments are not available for your account.",
  assessment_demo: "The Demo cannot request an Assessment.",
  assessment_open: "An Update is already on its way.",
  assessment_limit: "You have used all 5 Updates of the last 24 hours. Try again later.",
};

/** Update: files a request for a new Assessment; the worker on the VM picks it up. */
export async function requestAssessment(): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { data, error } = await writable.supabase.rpc("request_assessment");
  if (error)
    return { ok: false, error: MESSAGES[error.message] ?? "Something went wrong. Try again." };
  revalidatePath("/goal");
  return { ok: true, data: { id: data } };
}

/**
 * Saves the Interview goal. Users have no write grant on profiles: the service role writes it,
 * filtered by the caller's own id, as the other profile settings (ADR 0002).
 */
export async function updateInterviewGoal(
  input: unknown,
): Promise<ActionResult<{ goal: string | null }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const checked = checkInterviewGoal(String(input ?? ""));
  if (!checked.ok) return checked;
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ interview_goal: checked.value })
    .eq("user_id", writable.user.id);
  if (error) {
    console.error("interview goal update failed", error);
    return { ok: false, error: "Saving failed. Try again." };
  }
  revalidatePath("/goal");
  return { ok: true, data: { goal: checked.value } };
}
