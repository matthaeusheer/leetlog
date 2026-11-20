"use server";

import { revalidatePath } from "next/cache";
import { addDays } from "@/lib/dates";
import { nextInterval } from "@/lib/srs";
import { requireUser } from "@/lib/supabase/server";
import type { ActionResult, Pattern } from "@/lib/types";

export type PatternFields = Pick<
  Pattern,
  "title" | "section" | "rule" | "why" | "example" | "trap"
>;

const blankToNull = (value: string | null) => (value?.trim() ? value : null);

export async function savePattern(id: string, fields: PatternFields): Promise<ActionResult> {
  const { supabase } = await requireUser();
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
      error: error.code === "23505" ? "A pattern with that title already exists." : error.message,
    };
  }
  revalidatePath("/patterns");
  return { ok: true, data: null };
}

/** Creates "Untitled pattern" (or "… 2", …) to be filled in on its edit page. */
export async function createPattern(): Promise<ActionResult<{ id: string }>> {
  const { supabase } = await requireUser();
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
  if (error) return { ok: false, error: error.message };
  revalidatePath("/patterns");
  return { ok: true, data: { id: data.id } };
}

export async function deletePattern(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("patterns").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/patterns");
  return { ok: true, data: null };
}

/** Recall result: "Got it" climbs the interval ladder, "Again" resets it to 1 day. */
export async function reviewPattern(
  id: string,
  gotIt: boolean,
  today: string,
): Promise<ActionResult<{ next_review: string; review_interval_days: number }>> {
  const { supabase } = await requireUser();
  const { data: pattern, error } = await supabase
    .from("patterns")
    .select("review_interval_days")
    .eq("id", id)
    .single();
  if (error) return { ok: false, error: error.message };
  const interval = nextInterval(pattern.review_interval_days, gotIt);
  const update = { review_interval_days: interval, next_review: addDays(today, interval) };
  const { error: updateError } = await supabase.from("patterns").update(update).eq("id", id);
  if (updateError) return { ok: false, error: updateError.message };
  revalidatePath("/");
  return { ok: true, data: update };
}
