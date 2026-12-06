"use server";

import { revalidatePath } from "next/cache";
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
  revalidatePath("/skills");
  return { ok: true, data: { id: data } };
}
