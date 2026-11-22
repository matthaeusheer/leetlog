import "server-only";
import { friendlyDbError } from "@/lib/limits";
import { type EntityRef, normalizeLink } from "@/lib/links";
import type { ServerClient } from "@/lib/supabase/server";
import type { EntityKind } from "@/lib/types";

const TABLE = {
  problem: "problems",
  template: "templates",
  pattern: "patterns",
  topic: "topics",
} as const satisfies Record<EntityKind, string>;

/**
 * Whether every ref is one of the user's rows (RLS hides the rest). Links have no foreign keys,
 * as either end can be any table, so this is what stops a link to nothing.
 */
export async function refsExist(supabase: ServerClient, refs: EntityRef[]): Promise<boolean> {
  for (const kind of Object.keys(TABLE) as EntityKind[]) {
    const ids = [...new Set(refs.filter((ref) => ref.kind === kind).map((ref) => ref.id))];
    if (!ids.length) continue;
    const { count, error } = await supabase
      .from(TABLE[kind])
      .select("id", { count: "exact", head: true })
      .in("id", ids);
    if (error || count !== ids.length) return false;
  }
  return true;
}

/**
 * Links a new item to everything picked before it was stored. Returns the error, if any. The refs
 * are checked by the caller (`isEntityRefList`), and here that they exist.
 */
export async function insertLinks(
  supabase: ServerClient,
  self: EntityRef,
  links: EntityRef[],
): Promise<string | null> {
  if (!links.length) return null;
  if (!(await refsExist(supabase, links))) return "A linked item no longer exists.";
  const { error } = await supabase.from("links").upsert(
    links.map((link) => normalizeLink(self, link)),
    { onConflict: "user_id,a_kind,a_id,b_kind,b_id", ignoreDuplicates: true },
  );
  return error ? friendlyDbError(error) : null;
}
