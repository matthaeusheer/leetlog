"use server";

import { revalidatePath } from "next/cache";
import { recallProblem, whyProblem } from "@/lib/library/unlock";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

/** The database's refusals (`raise exception 'library_...'`), as the person can act on them. */
const MESSAGES: Record<string, string> = {
  library_locked: "Log an attempt on a related problem or write your recall first.",
  library_limit: "You have added 3 this week already. Try again when one frees up.",
  library_added: "You already added this.",
  library_name_taken:
    "You already have one with this name. Rename or delete yours first, then add this one.",
  library_why: "Say in a sentence why you are adding this.",
  library_recall: "Say a bit more: write at least a short sentence, from memory.",
  library_missing: "This item is no longer in the Library.",
};

const explain = (error: { message: string }) =>
  MESSAGES[error.message] ?? "Something went wrong. Try again.";

/** Unlocks an item by a recall answer written from memory. */
export async function recallItem(slug: string, text: string): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const problem = recallProblem(text);
  if (problem) return { ok: false, error: problem };
  const { error } = await writable.supabase.rpc("library_record_recall", {
    p_slug: slug,
    p_text: text,
  });
  if (error) return { ok: false, error: explain(error) };
  revalidatePath(`/library/${slug}`);
  revalidatePath("/library");
  return { ok: true, data: null };
}

/** Adopts an item: one database function checks the gates and makes the copy. */
export async function adoptItem(
  slug: string,
  why: string,
  problemIds: string[],
): Promise<ActionResult<{ kind: "template" | "pattern"; id: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const problem = whyProblem(why);
  if (problem) return { ok: false, error: problem };
  if (problemIds.length > 20) return { ok: false, error: "Too many problems to link." };
  const { data, error } = await writable.supabase.rpc("adopt_library_item", {
    p_slug: slug,
    p_why: why,
    p_problem_ids: problemIds,
  });
  if (error) return { ok: false, error: explain(error) };
  const copy = data as { kind: "template" | "pattern"; id: string };
  revalidatePath("/library");
  revalidatePath(`/library/${slug}`);
  revalidatePath(copy.kind === "template" ? "/templates" : "/patterns");
  return { ok: true, data: copy };
}
