"use server";

import { revalidatePath } from "next/cache";
import { insertLinks } from "@/features/links/insert";
import { friendlyDbError } from "@/lib/limits";
import type { EntityRef } from "@/lib/links";
import { requireWritableUser, type ServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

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

export type ExampleInput = { id?: string; title: string; language: string; code: string };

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

/** Stores the examples in order; existing ones keep their ids. */
async function storeExamples(
  supabase: ServerClient,
  templateId: string,
  examples: ExampleInput[],
): Promise<string | null> {
  if (!examples.length) return null;
  const { error } = await supabase.from("code_examples").upsert(
    examples.map((example, position) => ({
      ...(example.id ? { id: example.id } : {}),
      template_id: templateId,
      title: example.title.trim() || `Example ${position + 1}`,
      language: example.language || "python",
      code: example.code,
      position,
    })),
  );
  return error ? friendlyDbError(error) : null;
}

export async function saveTemplate(
  id: string,
  fields: TemplateFields,
  examples: ExampleInput[],
): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  // `single` fails when there is nothing to update (deleted in another tab), so no text is lost.
  const { error } = await supabase.from("templates").update(row).eq("id", id).select("id").single();
  if (error) return { ok: false, error: saveError(error) };

  const keep = examples.filter((example) => example.id).map((example) => example.id as string);
  const remove = supabase.from("code_examples").delete().eq("template_id", id);
  const { error: deleteError } = keep.length
    ? await remove.not("id", "in", `(${keep.join(",")})`)
    : await remove;
  if (deleteError) return { ok: false, error: deleteError.message };
  const exampleError = await storeExamples(supabase, id, examples);
  if (exampleError) return { ok: false, error: exampleError };
  revalidatePath("/templates");
  return { ok: true, data: { id } };
}

/** Stores a new template with the examples and links added while writing it. */
export async function createTemplate(
  fields: TemplateFields,
  examples: ExampleInput[],
  links: EntityRef[],
): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const row = toRow(fields);
  if (!row) return REQUIRED;
  const { data, error } = await supabase.from("templates").insert(row).select("id").single();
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
  return { ok: true, data: { id: data.id } };
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error) };
  revalidatePath("/templates");
  return { ok: true, data: null };
}
