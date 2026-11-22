"use server";

import { revalidatePath } from "next/cache";
import { friendlyDbError } from "@/lib/limits";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult, Pattern } from "@/lib/types";

export type PatternFields = Pick<
  Pattern,
  "title" | "section" | "rule" | "why" | "example" | "trap"
>;

const blankToNull = (value: string | null) => (value?.trim() ? value : null);

export async function savePattern(id: string, fields: PatternFields): Promise<ActionResult> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  if (!fields.title.trim() || !fields.rule.trim()) {
    return { ok: false, error: "Title and rule are required." };
  }
  const { error } = await supabase
    .from("patterns")
    .update({
      title: fields.title.trim(),
      section: blankToNull(fields.section),
      rule: fields.rule.trim(),
      why: blankToNull(fields.why),
      example: blankToNull(fields.example),
      trap: blankToNull(fields.trap),
    })
    .eq("id", id);
  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "A pattern with that title already exists."
          : friendlyDbError(error),
    };
  }
  revalidatePath("/patterns");
  return { ok: true, data: null };
}

/** Creates "Untitled pattern" (or "… 2", …) to be filled in on its edit page. */
export async function createPattern(): Promise<ActionResult<{ id: string }>> {
  const writable = await requireWritableUser();
  if (!writable.ok) return writable;
  const { supabase } = writable;
  const { data: existing } = await supabase
    .from("patterns")
    .select("title")
    .ilike("title", "Untitled pattern%");
  const taken = new Set((existing ?? []).map((row) => row.title));
  let title = "Untitled pattern";
  for (let index = 2; taken.has(title); index++) title = `Untitled pattern ${index}`;
  const { data, error } = await supabase
    .from("patterns")
    .insert({ title, rule: "If … → do …" })
    .select("id")
    .single();
  if (error) return { ok: false, error: friendlyDbError(error) };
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
