"use server";

import { revalidatePath } from "next/cache";
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import {
  type EntityRef,
  isEntityRef,
  isEntityRefList,
  isUuidList,
  MAX_DRAFT_LINKS,
  normalizeLink,
} from "@/lib/links";
import { readableUser, requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { insertLinks, refsExist } from "./insert";
import { type LinkedEntity, loadLinks } from "./queries";
import { type EntityOption, likePattern, ROW_KINDS, type RowKind, searchKind } from "./search";
import {
  NO_SUGGESTIONS,
  parseSuggestInput,
  type SuggestInput,
  type Suggestions,
} from "./suggest-input";
import { loadSuggestions } from "./suggestions";

export type { EntityOption } from "./search";
export type { Suggestion, Suggestions } from "./suggest-input";

const INVALID: ActionResult<never> = { ok: false, error: "That is not something to link." };

export async function getLinks(ref: EntityRef): Promise<ActionResult<LinkedEntity[]>> {
  const viewer = await readableUser();
  if (!viewer) return { ok: false, error: SIGNED_OUT_MESSAGE };
  if (!isEntityRef(ref)) return INVALID;
  try {
    return { ok: true, data: await loadLinks(viewer.supabase, ref) };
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

export async function addLink(from: EntityRef, to: EntityRef): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  if (!isEntityRef(from) || !isEntityRef(to)) return INVALID;
  if (from.kind === to.kind && from.id === to.id) {
    return { ok: false, error: "An entry can't link to itself." };
  }
  // A delete between this check and the insert can still leave one stray row (no FKs): the
  // delete triggers have run by then. Accepted, see ADR 0007.
  if (!(await refsExist(writable.supabase, [from, to]))) {
    return { ok: false, error: "That item no longer exists." };
  }
  const { error } = await writable.supabase.from("links").upsert(normalizeLink(from, to), {
    onConflict: "user_id,a_kind,a_id,b_kind,b_id",
    ignoreDuplicates: true,
  });
  if (error) return { ok: false, error: error.message };
  revalidateLinks();
  return { ok: true, data: null };
}

/**
 * Links an item just stored to everything picked before it was (the phone Log sheet's new
 * Problem, whose insert is the Tracker's own).
 */
export async function addLinks(from: EntityRef, to: EntityRef[]): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  if (!isEntityRef(from) || !isEntityRefList(to)) return INVALID;
  if (to.some((ref) => ref.kind === from.kind && ref.id === from.id)) {
    return { ok: false, error: "An entry can't link to itself." };
  }
  if (!(await refsExist(writable.supabase, [from]))) {
    return { ok: false, error: "That item no longer exists." };
  }
  const error = await insertLinks(writable.supabase, from, to);
  if (error) return { ok: false, error };
  revalidateLinks();
  return { ok: true, data: null };
}

export async function removeLink(from: EntityRef, to: EntityRef): Promise<ActionResult> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  if (!isEntityRef(from) || !isEntityRef(to)) return INVALID;
  const pair = normalizeLink(from, to);
  const { error } = await writable.supabase
    .from("links")
    .delete()
    .eq("a_kind", pair.a_kind)
    .eq("a_id", pair.a_id)
    .eq("b_kind", pair.b_kind)
    .eq("b_id", pair.b_id);
  if (error) return { ok: false, error: error.message };
  revalidateLinks();
  return { ok: true, data: null };
}

/**
 * Narrows the picker: one kind only, items sharing one of `topics` suggested first, `skip` (ids
 * already linked) left out.
 */
export type SearchScope = { kind: RowKind; topics?: string[]; skip?: string[] };

/** The most Topics a scoped search ranks by. */
const MAX_SCOPE_TOPICS = 20;

const isScope = (value: unknown): value is SearchScope => {
  if (typeof value !== "object" || value === null) return false;
  const { kind, topics, skip } = value as Record<string, unknown>;
  return (
    typeof kind === "string" &&
    (ROW_KINDS as readonly string[]).includes(kind) &&
    (topics === undefined || isUuidList(topics, MAX_SCOPE_TOPICS)) &&
    (skip === undefined || isUuidList(skip, MAX_DRAFT_LINKS))
  );
};

/**
 * Title search for the link picker: across every kind, or within `scope.kind` only. An empty query
 * lists suggestions.
 */
export async function searchEntities(
  query: string,
  scope?: SearchScope,
): Promise<ActionResult<EntityOption[]>> {
  const viewer = await readableUser();
  if (!viewer) return { ok: false, error: SIGNED_OUT_MESSAGE };
  const { supabase } = viewer;
  if (typeof query !== "string") return { ok: true, data: [] };
  const needle = query.trim().slice(0, 200);
  if (scope !== undefined) {
    if (!isScope(scope)) return INVALID;
    const { kind, topics = [], skip = [] } = scope;
    return { ok: true, data: await searchKind(supabase, kind, { needle, topics, skip }) };
  }
  const pattern = likePattern(needle);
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
    // Every matching Topic, in the user's order: few enough that the picker's list just scrolls.
    supabase.from("topics").select("id, name").ilike("name", pattern).order("position"),
  ]);
  return {
    ok: true,
    data: [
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
      ...(topics.data ?? []).map((row) => ({
        kind: "topic" as const,
        id: row.id,
        title: row.name,
      })),
    ],
  };
}

/**
 * Suggested links for the item being edited, per kind, best first (ADR 0016). Reads only; the
 * demo gets none.
 */
export async function suggestLinks(input: SuggestInput): Promise<ActionResult<Suggestions>> {
  const viewer = await readableUser();
  if (!viewer) return { ok: false, error: SIGNED_OUT_MESSAGE };
  const parsed = parseSuggestInput(input);
  if (!parsed) return INVALID;
  if (viewer.kind === "demo") return { ok: true, data: NO_SUGGESTIONS };
  try {
    return { ok: true, data: await loadSuggestions(viewer.supabase, viewer.user.id, parsed) };
  } catch {
    // A hint, not worth a database message in the browser.
    return { ok: false, error: "No suggestions right now." };
  }
}
