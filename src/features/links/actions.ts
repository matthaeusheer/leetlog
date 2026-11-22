"use server";

import { revalidatePath } from "next/cache";
import { type EntityRef, linkPairFilter, normalizeLink } from "@/lib/links";
import { requireUser, requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult, EntityKind } from "@/lib/types";
import { type LinkedEntity, loadLinks } from "./queries";

export async function getLinks(ref: EntityRef): Promise<ActionResult<LinkedEntity[]>> {
  const { supabase } = await requireUser();
  try {
    return { ok: true, data: await loadLinks(supabase, ref) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Failed to load links" };
  }
}

/**
 * The pages that render links on the server. Revalidating any path also empties the browser's
 * cache of every page, so the Tracker's sheet (which loads its links itself) is fresh too.
 */
function revalidateLinks() {
  for (const path of ["/templates", "/patterns", "/graph"]) revalidatePath(path);
}

const TABLE = {
  problem: "problems",
  template: "templates",
  pattern: "patterns",
  topic: "topics",
} as const satisfies Record<EntityKind, string>;

export async function addLink(from: EntityRef, to: EntityRef): Promise<ActionResult> {
  if (from.kind === to.kind && from.id === to.id) {
    return { ok: false, error: "An entry can't link to itself." };
  }
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  // Links have no foreign keys (either end can be any table): refuse an end deleted meanwhile.
  for (const ref of [from, to]) {
    const { count } = await writable.supabase
      .from(TABLE[ref.kind])
      .select("id", { count: "exact", head: true })
      .eq("id", ref.id);
    if (!count) return { ok: false, error: "That item no longer exists." };
  }
  const { error } = await writable.supabase.from("links").upsert(normalizeLink(from, to), {
    onConflict: "user_id,a_kind,a_id,b_kind,b_id",
    ignoreDuplicates: true,
  });
  if (error) return { ok: false, error: error.message };
  revalidateLinks();
  return { ok: true, data: null };
}

export async function removeLink(from: EntityRef, to: EntityRef): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const { error } = await writable.supabase.from("links").delete().or(linkPairFilter(from, to));
  if (error) return { ok: false, error: error.message };
  revalidateLinks();
  return { ok: true, data: null };
}

export type EntityOption = {
  kind: EntityKind;
  id: string;
  title: string;
  detail?: string;
};

/** Title search across linkable entities, for the link picker. */
export async function searchEntities(query: string): Promise<EntityOption[]> {
  const { supabase } = await requireUser();
  const needle = query.trim();
  const pattern = `%${needle.replace(/[%_]/g, (char) => `\\${char}`)}%`;
  const number = /^\d+$/.test(needle) ? Number(needle) : null;
  const limit = needle ? 6 : 4;
  const problems = supabase.from("problems").select("id, name, leetcode_number").limit(limit);
  const [problemRows, templates, patterns, topics] = await Promise.all([
    number !== null
      ? problems.eq("leetcode_number", number)
      : needle
        ? problems.ilike("name", pattern)
        : problems.order("updated_at", { ascending: false }),
    supabase.from("templates").select("id, name").ilike("name", pattern).limit(limit),
    supabase.from("patterns").select("id, title").ilike("title", pattern).limit(limit),
    supabase
      .from("topics")
      .select("id, name")
      .ilike("name", pattern)
      .order("position")
      .limit(limit),
  ]);
  return [
    ...(problemRows.data ?? []).map((row) => ({
      kind: "problem" as const,
      id: row.id,
      title: row.name,
      detail: row.leetcode_number ? `#${row.leetcode_number}` : undefined,
    })),
    ...(templates.data ?? []).map((row) => ({
      kind: "template" as const,
      id: row.id,
      title: row.name,
    })),
    ...(patterns.data ?? []).map((row) => ({
      kind: "pattern" as const,
      id: row.id,
      title: row.title,
    })),
    ...(topics.data ?? []).map((row) => ({ kind: "topic" as const, id: row.id, title: row.name })),
  ];
}
