"use server";

import { revalidatePath } from "next/cache";
import { friendlyDbError } from "@/lib/limits";
import { requireWritableUser } from "@/lib/supabase/server";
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

export async function saveTemplate(
  id: string,
  fields: TemplateFields,
  examples: ExampleInput[],
): Promise<ActionResult<{ slug: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  if (!fields.name.trim()) return { ok: false, error: "Name is required." };
  const { data, error } = await supabase
    .from("templates")
    .update({
      name: fields.name.trim(),
      topic_id: fields.topic_id,
      signals: blankToNull(fields.signals),
      data_structures: blankToNull(fields.data_structures),
      time_complexity: blankToNull(fields.time_complexity),
      space_complexity: blankToNull(fields.space_complexity),
      variations: blankToNull(fields.variations),
      pitfalls: blankToNull(fields.pitfalls),
    })
    .eq("id", id)
    .select("slug")
    .single();
  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "A template with that name already exists."
          : friendlyDbError(error),
    };
  }

  // Replace the examples in order; keeps ids of existing ones.
  const keep = examples.filter((example) => example.id).map((example) => example.id as string);
  const remove = supabase.from("code_examples").delete().eq("template_id", id);
  const { error: deleteError } = keep.length
    ? await remove.not("id", "in", `(${keep.join(",")})`)
    : await remove;
  if (deleteError) return { ok: false, error: deleteError.message };
  if (examples.length) {
    const { error: upsertError } = await supabase.from("code_examples").upsert(
      examples.map((example, position) => ({
        ...(example.id ? { id: example.id } : {}),
        template_id: id,
        title: example.title.trim() || `Example ${position + 1}`,
        language: example.language || "python",
        code: example.code,
        position,
      })),
    );
    if (upsertError) return { ok: false, error: friendlyDbError(upsertError) };
  }
  revalidatePath("/templates");
  return { ok: true, data: { slug: data.slug ?? "" } };
}

/** Creates "Untitled template" (or "… 2", "… 3") to be named on its edit page. */
export async function createTemplate(): Promise<ActionResult<{ slug: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { data: existing } = await supabase
    .from("templates")
    .select("name")
    .ilike("name", "Untitled template%");
  const taken = new Set((existing ?? []).map((row) => row.name));
  let name = "Untitled template";
  for (let index = 2; taken.has(name); index++) name = `Untitled template ${index}`;
  const { data, error } = await supabase.from("templates").insert({ name }).select("slug").single();
  if (error) return { ok: false, error: friendlyDbError(error) };
  revalidatePath("/templates");
  return { ok: true, data: { slug: data.slug ?? "" } };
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
