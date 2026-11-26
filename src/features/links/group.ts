import { ENTITY_KINDS } from "@/lib/entity-kinds";
import type { EntityKind, Link } from "@/lib/types";
import type { LinkedEntity } from "./queries";

export type LinkRow = Pick<Link, "a_kind" | "a_id" | "b_kind" | "b_id">;

/** One end of a link seen from the other: `owner` is linked to `kind:id`. */
export type LinkRef = { owner: string; kind: EntityKind; id: string };

/**
 * The links of every item of one kind. Links are undirected, so either end can be the owner; a
 * link between two items of that kind belongs to both.
 */
export function linkRefs(rows: LinkRow[], kind: EntityKind): LinkRef[] {
  return rows.flatMap((row) => {
    const refs: LinkRef[] = [];
    if (row.a_kind === kind) refs.push({ owner: row.a_id, kind: row.b_kind, id: row.b_id });
    if (row.b_kind === kind) refs.push({ owner: row.b_id, kind: row.a_kind, id: row.a_id });
    return refs;
  });
}

/** Problems by LeetCode number (unnumbered last), everything else by title. */
export function sortLinks(links: LinkedEntity[]): LinkedEntity[] {
  return [...links].sort(
    (a, b) =>
      (a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER) ||
      a.title.localeCompare(b.title, undefined, { numeric: true }),
  );
}

/** Links of one kind shown before "+N": on a card, and in the Editor or a Problem's sheet. */
export const CARD_LINKS_SHOWN = 4;
export const PANEL_LINKS_SHOWN = 12;

/** Links by kind, for kinds that have any: at most `limit` of each, and how many more there are. */
export function linkGroups(links: LinkedEntity[], limit: number, hide: readonly EntityKind[] = []) {
  return ENTITY_KINDS.filter(({ kind }) => !hide.includes(kind)).flatMap((meta) => {
    const all = sortLinks(links.filter((link) => link.kind === meta.kind));
    if (!all.length) return [];
    const shown = all.slice(0, limit);
    return [{ ...meta, all, shown, more: all.length - shown.length }];
  });
}

export type LinkGroup = ReturnType<typeof linkGroups>[number];
