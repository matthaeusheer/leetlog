import "server-only";
import { loadLinksByOwner } from "@/features/links/queries";
import type { ServerClient } from "@/lib/supabase/server";
import type { Pattern } from "@/lib/types";
import type { PatternEntry } from "./topics";

const PATTERN_COLUMNS =
  "id, title, section, rule, why, example, trap, library_item_id, why_note, touched_at, created_at, updated_at";

/** All patterns with their links, everything the Patterns page and its Editor show. */
export async function loadPatterns(supabase: ServerClient): Promise<PatternEntry[]> {
  const [patterns, links] = await Promise.all([
    supabase.from("patterns").select(PATTERN_COLUMNS).order("created_at").order("title"),
    loadLinksByOwner(supabase, "pattern"),
  ]);
  if (patterns.error) throw patterns.error;
  return (patterns.data as Pattern[]).map((pattern) => ({
    id: pattern.id,
    pattern,
    links: links.get(pattern.id) ?? [],
  }));
}
