import "server-only";
import { friendlyDbError } from "@/lib/limits";
import { type EntityRef, normalizeLink } from "@/lib/links";
import type { ServerClient } from "@/lib/supabase/server";

/** Links a new item to everything picked before it was stored. Returns the error, if any. */
export async function insertLinks(
  supabase: ServerClient,
  self: EntityRef,
  links: EntityRef[],
): Promise<string | null> {
  if (!links.length) return null;
  const { error } = await supabase
    .from("links")
    .insert(links.map((link) => normalizeLink(self, link)));
  return error ? friendlyDbError(error) : null;
}
