import type { EntityKind, Link } from "@/lib/types";
import { ENTITY_KINDS } from "./entity-kinds";
import type { LinkedEntity } from "./queries";

export type LinkRow = Pick<Link, "id" | "a_kind" | "a_id" | "b_kind" | "b_id" | "created_at">;

/** One end of a link seen from the other: `owner` is linked to `kind:id`. */
export type LinkRef = {
  owner: string;
  linkId: string;
  kind: EntityKind;
  id: string;
  createdAt: string | null;
};

/**
 * The links of every item of one kind. Links are undirected, so either end can be the owner; a
 * link between two items of that kind belongs to both.
 */
export function linkRefs(rows: LinkRow[], kind: EntityKind): LinkRef[] {
  return rows.flatMap((row) => {
    const common = { linkId: row.id, createdAt: row.created_at };
    const refs: LinkRef[] = [];
    if (row.a_kind === kind)
      refs.push({ ...common, owner: row.a_id, kind: row.b_kind, id: row.b_id });
    if (row.b_kind === kind)
      refs.push({ ...common, owner: row.b_id, kind: row.a_kind, id: row.a_id });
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

/**
 * Links by kind, for kinds that have any: the first few of each and how many more there are. One
 * over the limit is shown whole: "+1" would take the same space.
 */
export function linkGroups(links: LinkedEntity[], limit: number, hide: EntityKind[] = []) {
  return ENTITY_KINDS.filter(({ kind }) => !hide.includes(kind)).flatMap((meta) => {
    const all = sortLinks(links.filter((link) => link.kind === meta.kind));
    if (!all.length) return [];
    const shown = all.length > limit + 1 ? all.slice(0, limit) : all;
    return [{ ...meta, all, shown, more: all.length - shown.length }];
  });
}

export type LinkGroup = ReturnType<typeof linkGroups>[number];
