import "server-only";
import type { EntityRef } from "@/lib/links";
import type { ServerClient } from "@/lib/supabase/server";
import { type Tint, toTint } from "@/lib/tints";
import type { EntityKind } from "@/lib/types";
import { type LinkRow, linkRefs } from "./group";

export type LinkedEntity = {
  linkId: string | null;
  kind: EntityKind;
  id: string;
  title: string;
  tint?: Tint;
  difficulty?: string | null;
  number?: number | null;
  createdAt: string | null;
};

const LINK_COLUMNS = "id, a_kind, a_id, b_kind, b_id, created_at";
/** PostgREST returns at most this many rows per request. */
const PAGE = 1000;
/** Ids per request: a few hundred uuids no longer fit in one URL. */
const ID_BATCH = 100;

/** Every entity linked to `ref` (links are undirected), resolved to titles. */
export async function loadLinks(supabase: ServerClient, ref: EntityRef): Promise<LinkedEntity[]> {
  const { data, error } = await supabase
    .from("links")
    .select(LINK_COLUMNS)
    .or(
      `and(a_kind.eq.${ref.kind},a_id.eq.${ref.id}),and(b_kind.eq.${ref.kind},b_id.eq.${ref.id})`,
    );
  if (error) throw error;
  return resolveEntities(
    supabase,
    linkRefs(data, ref.kind).filter((link) => link.owner === ref.id),
  );
}

/** The links of all items of one kind, by item id (for the Templates and Patterns cards). */
export async function loadLinksByOwner(
  supabase: ServerClient,
  kind: EntityKind,
): Promise<Map<string, LinkedEntity[]>> {
  const rows: LinkRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("links")
      .select(LINK_COLUMNS)
      .or(`a_kind.eq.${kind},b_kind.eq.${kind}`)
      .order("id")
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  const refs = linkRefs(rows, kind);
  const entities = await loadEntities(supabase, refs);
  const byOwner = new Map<string, LinkedEntity[]>();
  for (const ref of refs) {
    const entity = entities.get(ref.id);
    if (!entity) continue;
    const list = byOwner.get(ref.owner) ?? [];
    list.push({ ...entity, linkId: ref.linkId, createdAt: ref.createdAt });
    byOwner.set(ref.owner, list);
  }
  return byOwner;
}

async function resolveEntities(
  supabase: ServerClient,
  refs: { linkId: string; kind: EntityKind; id: string; createdAt: string | null }[],
): Promise<LinkedEntity[]> {
  const entities = await loadEntities(supabase, refs);
  return refs
    .flatMap((ref) => {
      const entity = entities.get(ref.id);
      return entity ? [{ ...entity, linkId: ref.linkId, createdAt: ref.createdAt }] : [];
    })
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
}

type Entity = Omit<LinkedEntity, "linkId" | "createdAt">;

/** Titles and details of the referenced entities, by id. */
async function loadEntities(supabase: ServerClient, refs: EntityRef[]) {
  const load = async <Row>(
    kind: EntityKind,
    query: (
      ids: string[],
    ) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
  ): Promise<Row[]> => {
    const ids = [...new Set(refs.filter((ref) => ref.kind === kind).map((ref) => ref.id))];
    const batches = Array.from({ length: Math.ceil(ids.length / ID_BATCH) }, (_, index) =>
      ids.slice(index * ID_BATCH, (index + 1) * ID_BATCH),
    );
    const results = await Promise.all(batches.map((batch) => query(batch)));
    return results.flatMap(({ data, error }) => {
      if (error) throw error;
      return data ?? [];
    });
  };
  const [problems, templates, patterns, topics] = await Promise.all([
    load("problem", (ids) =>
      supabase.from("problems").select("id, name, difficulty, leetcode_number").in("id", ids),
    ),
    load("template", (ids) => supabase.from("templates").select("id, name").in("id", ids)),
    load("pattern", (ids) => supabase.from("patterns").select("id, title").in("id", ids)),
    load("topic", (ids) => supabase.from("topics").select("id, name, hue").in("id", ids)),
  ]);
  const byId = new Map<string, Entity>();
  for (const row of problems)
    byId.set(row.id, {
      kind: "problem",
      id: row.id,
      title: row.name,
      difficulty: row.difficulty,
      number: row.leetcode_number,
    });
  for (const row of templates) byId.set(row.id, { kind: "template", id: row.id, title: row.name });
  for (const row of patterns) byId.set(row.id, { kind: "pattern", id: row.id, title: row.title });
  for (const row of topics)
    byId.set(row.id, { kind: "topic", id: row.id, title: row.name, tint: toTint(row.hue) });
  return byId;
}
