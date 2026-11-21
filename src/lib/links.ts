import type { EntityKind } from "./types";

export type EntityRef = { kind: EntityKind; id: string };

/** Mirrors the DB's normalised (a < b, byte-wise) storage of an undirected link. */
export function normalizeLink(first: EntityRef, second: EntityRef) {
  const key = (ref: EntityRef) => `${ref.kind}\u0000${ref.id}`;
  const [a, b] = key(first) < key(second) ? [first, second] : [second, first];
  return { a_kind: a.kind, a_id: a.id, b_kind: b.kind, b_id: b.id };
}

/** PostgREST filter matching the link between two entities in either order. */
export function linkPairFilter(first: EntityRef, second: EntityRef) {
  const { a_kind, a_id, b_kind, b_id } = normalizeLink(first, second);
  return `and(a_kind.eq.${a_kind},a_id.eq.${a_id},b_kind.eq.${b_kind},b_id.eq.${b_id})`;
}

export const ENTITY_HREF: Record<EntityKind, (id: string, slug?: string | null) => string> = {
  problem: (id) => `/tracker?problem=${id}`,
  template: (id, slug) => `/templates/${slug ?? id}`,
  pattern: (id) => `/patterns/${id}`,
  topic: (id) => `/patterns?topic=${id}`,
};
