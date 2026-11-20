import "server-only";
import type { Hue } from "@/lib/hues";
import { toHue } from "@/lib/hues";
import type { EntityRef } from "@/lib/links";
import type { ServerClient } from "@/lib/supabase/server";
import type { EntityKind } from "@/lib/types";

export type LinkedEntity = {
  linkId: string | null;
  kind: EntityKind;
  id: string;
  title: string;
  slug?: string | null;
  hue?: Hue;
  difficulty?: string | null;
  number?: number | null;
  createdAt: string | null;
};

/** Every entity linked to `ref` (links are undirected), resolved to titles. */
export async function loadLinks(supabase: ServerClient, ref: EntityRef): Promise<LinkedEntity[]> {
  const { data, error } = await supabase
    .from("links")
    .select("id, a_kind, a_id, b_kind, b_id, created_at")
    .or(
      `and(a_kind.eq.${ref.kind},a_id.eq.${ref.id}),and(b_kind.eq.${ref.kind},b_id.eq.${ref.id})`,
    );
  if (error) throw error;
  const others = data.map((link) =>
    link.a_kind === ref.kind && link.a_id === ref.id
      ? { linkId: link.id, kind: link.b_kind, id: link.b_id, createdAt: link.created_at }
      : { linkId: link.id, kind: link.a_kind, id: link.a_id, createdAt: link.created_at },
  );
  return resolveEntities(supabase, others);
}

export async function resolveEntities(
  supabase: ServerClient,
  refs: { linkId: string | null; kind: EntityKind; id: string; createdAt: string | null }[],
): Promise<LinkedEntity[]> {
  const ids = (kind: EntityKind) => refs.filter((ref) => ref.kind === kind).map((ref) => ref.id);
  const [problems, templates, patterns, topics] = await Promise.all([
    ids("problem").length
      ? supabase
          .from("problems")
          .select("id, name, difficulty, leetcode_number")
          .in("id", ids("problem"))
      : null,
    ids("template").length
      ? supabase.from("templates").select("id, name, slug").in("id", ids("template"))
      : null,
    ids("pattern").length
      ? supabase.from("patterns").select("id, title").in("id", ids("pattern"))
      : null,
    ids("topic").length
      ? supabase.from("topics").select("id, name, hue").in("id", ids("topic"))
      : null,
  ]);
  const byId = new Map<string, Omit<LinkedEntity, "linkId" | "createdAt">>();
  for (const row of problems?.data ?? [])
    byId.set(row.id, {
      kind: "problem",
      id: row.id,
      title: row.name,
      difficulty: row.difficulty,
      number: row.leetcode_number,
    });
  for (const row of templates?.data ?? [])
    byId.set(row.id, { kind: "template", id: row.id, title: row.name, slug: row.slug });
  for (const row of patterns?.data ?? [])
    byId.set(row.id, { kind: "pattern", id: row.id, title: row.title });
  for (const row of topics?.data ?? [])
    byId.set(row.id, { kind: "topic", id: row.id, title: row.name, hue: toHue(row.hue) });

  return refs
    .flatMap((ref) => {
      const entity = byId.get(ref.id);
      return entity ? [{ ...entity, linkId: ref.linkId, createdAt: ref.createdAt }] : [];
    })
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
}
