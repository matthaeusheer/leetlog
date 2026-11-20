import "server-only";
import { type LinkedEntity, resolveEntities } from "@/features/links/queries";
import type { ServerClient } from "@/lib/supabase/server";
import type { Pattern } from "@/lib/types";

export const PATTERN_COLUMNS =
  "id, title, section, rule, why, example, trap, next_review, review_interval_days, created_at, updated_at";

/** All patterns with their links resolved (for the card grid and topic filter). */
export async function loadPatterns(supabase: ServerClient) {
  const [patterns, links] = await Promise.all([
    supabase.from("patterns").select(PATTERN_COLUMNS).order("created_at").order("title"),
    supabase
      .from("links")
      .select("id, a_kind, a_id, b_kind, b_id, created_at")
      .or("a_kind.eq.pattern,b_kind.eq.pattern"),
  ]);
  if (patterns.error) throw patterns.error;
  if (links.error) throw links.error;

  const refs = links.data.map((link) =>
    link.a_kind === "pattern"
      ? {
          owner: link.a_id,
          linkId: link.id,
          kind: link.b_kind,
          id: link.b_id,
          createdAt: link.created_at,
        }
      : {
          owner: link.b_id,
          linkId: link.id,
          kind: link.a_kind,
          id: link.a_id,
          createdAt: link.created_at,
        },
  );
  const resolved = await resolveEntities(supabase, refs);
  const byKey = new Map(resolved.map((entity) => [`${entity.linkId}`, entity]));
  const linksByPattern = new Map<string, LinkedEntity[]>();
  for (const ref of refs) {
    const entity = byKey.get(`${ref.linkId}`);
    if (!entity) continue;
    const list = linksByPattern.get(ref.owner) ?? [];
    list.push(entity);
    linksByPattern.set(ref.owner, list);
  }
  return (patterns.data as Pattern[]).map((pattern) => ({
    pattern,
    links: linksByPattern.get(pattern.id) ?? [],
  }));
}

export async function loadPattern(supabase: ServerClient, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data, error } = await supabase
    .from("patterns")
    .select(PATTERN_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Pattern | null;
}
