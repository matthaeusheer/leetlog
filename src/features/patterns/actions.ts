"use server";

import { revalidatePath } from "next/cache";
import { friendlyDbError } from "@/lib/limits";
import { type EntityRef, normalizeLink } from "@/lib/links";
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
  error.code === "23505" ? "A pattern with that title already exists." : friendlyDbError(error);

export async function savePattern(
  id: string,
  fields: PatternFields,
): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  const { error } = await supabase.from("patterns").update(row).eq("id", id);
  if (error) return { ok: false, error: saveError(error) };
  revalidatePath("/patterns");
  return { ok: true, data: { id } };
}

/** Stores a new pattern with the links picked while writing it. */
export async function createPattern(
  fields: PatternFields,
  links: EntityRef[],
): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  const { data, error } = await supabase.from("patterns").insert(row).select("id").single();
  if (error) return { ok: false, error: saveError(error) };
  if (links.length) {
    const self = { kind: "pattern" as const, id: data.id };
    const { error: linkError } = await supabase
      .from("links")
      .insert(links.map((link) => normalizeLink(self, link)));
    if (linkError) {
      // All or nothing, so saving again does not meet its own half-stored copy.
      await supabase.from("patterns").delete().eq("id", data.id);
      return { ok: false, error: friendlyDbError(linkError) };
    }
  }
  revalidatePath("/patterns");
  return { ok: true, data: { id: data.id } };
}

export async function deletePattern(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("patterns").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error) };
  revalidatePath("/patterns");
  return { ok: true, data: null };
}
