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

/**
 * Where a link to an entity goes: the Tracker's sheet for a problem, the Editor over the overview
 * for a template or pattern (ids, so links survive a rename).
 */
export const ENTITY_HREF: Record<EntityKind, (id: string) => string> = {
  problem: (id) => `/tracker?problem=${id}`,
  template: (id) => `/templates?template=${id}`,
  pattern: (id) => `/patterns?pattern=${id}`,
  topic: (id) => `/patterns?topic=${id}`,
};

/**
 * Templates and patterns once had a page each. Bookmarks to those open the Editor (a template's
 * old address used its slug, which still resolves). Temporary: browsers keep a permanent redirect
 * for good. They run before the proxy, so a signed-out visitor keeps the target through login.
 */
export const LEGACY_REDIRECTS = [
  { source: "/templates/:ref", destination: "/templates?template=:ref", permanent: false },
  { source: "/patterns/:ref", destination: "/patterns?pattern=:ref", permanent: false },
];
