"use server";

import { revalidatePath } from "next/cache";
import { whyNotUpdated } from "@/features/knowledge/stale";
import { insertLinks } from "@/features/links/insert";
import { friendlyDbError } from "@/lib/limits";
import { type EntityRef, isEntityRefList } from "@/lib/links";
import { requireWritableUser, type ServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { type ExampleInput, exampleRows } from "./examples";

export type { ExampleInput };

export type TemplateFields = {
  name: string;
  topic_id: string | null;
  signals: string | null;
  data_structures: string | null;
  time_complexity: string | null;
  space_complexity: string | null;
  variations: string | null;
  pitfalls: string | null;
};

const blankToNull = (value: string | null) => (value?.trim() ? value : null);

const REQUIRED: ActionResult<never> = { ok: false, error: "Name is required." };

/** The columns to write, or null when the name is empty. */
function toRow(fields: TemplateFields) {
  if (!fields.name.trim()) return null;
  return {
    name: fields.name.trim(),
    topic_id: fields.topic_id,
    signals: blankToNull(fields.signals),
    data_structures: blankToNull(fields.data_structures),
    time_complexity: blankToNull(fields.time_complexity),
    space_complexity: blankToNull(fields.space_complexity),
    variations: blankToNull(fields.variations),
    pitfalls: blankToNull(fields.pitfalls),
  };
}

const saveError = (error: { message: string; code?: string }) =>
  error.code === "23505"
    ? "A template with that name already exists."
    : error.code === "PGRST116"
      ? "This template no longer exists."
      : friendlyDbError(error);

/** Stores the examples in order, then drops the ones no longer there. Returns the error, if any. */
async function storeExamples(
  supabase: ServerClient,
  templateId: string,
  examples: ExampleInput[],
): Promise<string | null> {
  const rows = exampleRows(templateId, examples);
  if (rows.length) {
    const { error } = await supabase.from("code_examples").upsert(rows);
    if (error) return friendlyDbError(error);
  }
  const keep = rows.map((row) => row.id);
  const remove = supabase.from("code_examples").delete().eq("template_id", templateId);
  const { error } = keep.length
    ? await remove.not("id", "in", `(${keep.join(",")})`)
    : await remove;
  return error ? friendlyDbError(error) : null;
}

export async function saveTemplate(
  id: string,
  fields: TemplateFields,
  examples: ExampleInput[],
  /** `updated_at` when the Editor opened: a save over a newer version is refused once. */
  version: string,
): Promise<ActionResult<{ id: string; version: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  // The fields first: they fail most often (a taken name, saved or deleted in another tab), and
  // then nothing has changed. `single` fails when no row matched.
  const { data, error } = await supabase
    .from("templates")
    .update(row)
    .eq("id", id)
    .eq("updated_at", version)
    .select("id, updated_at")
    .single();
  if (error?.code === "PGRST116") {
    // Refresh the page too: the Editor then shows that it is gone, or holds the newer version.
    revalidatePath("/templates");
    return {
      ok: false,
      error: await whyNotUpdated(supabase, "templates", id, "This template no longer exists."),
    };
  }
  if (error) return { ok: false, error: saveError(error) };
  const exampleError = await storeExamples(supabase, id, examples);
  revalidatePath("/templates");
  if (exampleError) {
    return { ok: false, error: `Saved, except the code examples: ${exampleError}` };
  }
  return { ok: true, data: { id, version: data.updated_at } };
}

/** Stores a new template with the examples and links added while writing it. */
export async function createTemplate(
  fields: TemplateFields,
  examples: ExampleInput[],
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
    .from("templates")
    .insert(row)
    .select("id, updated_at")
    .single();
  if (error) return { ok: false, error: saveError(error) };
  const failed =
    (await storeExamples(supabase, data.id, examples)) ??
    (await insertLinks(supabase, { kind: "template", id: data.id }, links));
  if (failed) {
    // All or nothing, so saving again does not meet its own half-stored copy.
    await supabase.from("templates").delete().eq("id", data.id);
    return { ok: false, error: failed };
  }
  revalidatePath("/templates");
  return { ok: true, data: { id: data.id, version: data.updated_at } };
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error) };
  revalidatePath("/templates");
  return { ok: true, data: null };
}
