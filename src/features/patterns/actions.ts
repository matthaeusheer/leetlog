"use server";

import { revalidatePath } from "next/cache";
import { whyNotUpdated } from "@/features/knowledge/stale";
import { insertLinks } from "@/features/links/insert";
import { friendlyDbError } from "@/lib/limits";
import { type EntityRef, isEntityRefList } from "@/lib/links";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult, Pattern } from "@/lib/types";

export type PatternFields = Pick<Pattern, "title" | "rule" | "why" | "example" | "trap">;

const blankToNull = (value: string | null) => (value?.trim() ? value : null);

const REQUIRED: ActionResult<never> = { ok: false, error: "Title and rule are required." };

/** The columns to write, or null when a required field is empty. */
function toRow(fields: PatternFields) {
  if (!fields.title.trim() || !fields.rule.trim()) return null;
  return {
    title: fields.title.trim(),
    rule: fields.rule.trim(),
    why: blankToNull(fields.why),
    example: blankToNull(fields.example),
    trap: blankToNull(fields.trap),
  };
}

const saveError = (error: { message: string; code?: string }) =>
  error.code === "23505"
    ? "A pattern with that title already exists."
    : error.code === "PGRST116"
      ? "This pattern no longer exists."
      : friendlyDbError(error);

export async function savePattern(
  id: string,
  fields: PatternFields,
  /** `updated_at` when the Editor opened: a save over a newer version is refused once. */
  version: string,
): Promise<ActionResult<{ id: string; version: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  // `single` fails when there is nothing to update (deleted in another tab), so no text is lost.
  const { data, error } = await supabase
    .from("patterns")
    .update(row)
    .eq("id", id)
    .eq("updated_at", version)
    .select("updated_at")
    .single();
  if (error?.code === "PGRST116") {
    // Refresh the page too: the Editor then shows that it is gone, or holds the newer version.
    revalidatePath("/patterns");
    return {
      ok: false,
      error: await whyNotUpdated(supabase, "patterns", id, "This pattern no longer exists."),
    };
  }
  if (error) return { ok: false, error: saveError(error) };
  revalidatePath("/patterns");
  return { ok: true, data: { id, version: data.updated_at } };
}

/** Stores a new pattern with the links picked while writing it. */
export async function createPattern(
  fields: PatternFields,
  links: EntityRef[],
): Promise<ActionResult<{ id: string; version: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  if (!isEntityRefList(links))
    return { ok: false, error: "Too many links, or not something to link." };
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  const { data, error } = await supabase
    .from("patterns")
    .insert(row)
    .select("id, updated_at")
    .single();
  if (error) return { ok: false, error: saveError(error) };
  const failed = await insertLinks(supabase, { kind: "pattern", id: data.id }, links);
  if (failed) {
    // All or nothing, so saving again does not meet its own half-stored copy.
    await supabase.from("patterns").delete().eq("id", data.id);
    return { ok: false, error: failed };
  }
  revalidatePath("/patterns");
  return { ok: true, data: { id: data.id, version: data.updated_at } };
}

export async function deletePattern(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("patterns").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error) };
  revalidatePath("/patterns");
  return { ok: true, data: null };
}
