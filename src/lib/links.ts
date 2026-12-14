import type { EntityKind } from "./types";

export type EntityRef = { kind: EntityKind; id: string };

/** Mirrors the DB's normalised (a < b, byte-wise) storage of an undirected link. */
export function normalizeLink(first: EntityRef, second: EntityRef) {
  const key = (ref: EntityRef) => `${ref.kind}\u0000${ref.id}`;
  const [a, b] = key(first) < key(second) ? [first, second] : [second, first];
  return { a_kind: a.kind, a_id: a.id, b_kind: b.kind, b_id: b.id };
}

export const ENTITY_KIND_VALUES = ["problem", "template", "pattern", "topic"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a value from the browser is a uuid. */
export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

/**
 * Whether a value from the browser is a real entity reference: a known kind and a uuid. Server
 * Actions check this before a ref reaches a query, so nothing else can be smuggled into a filter.
 */
export function isEntityRef(value: unknown): value is EntityRef {
  if (typeof value !== "object" || value === null) return false;
  const { kind, id } = value as Record<string, unknown>;
  return (
    typeof kind === "string" &&
    (ENTITY_KIND_VALUES as readonly string[]).includes(kind) &&
    typeof id === "string" &&
    UUID.test(id)
  );
}

/** The most links a new item may be stored with at once. */
export const MAX_DRAFT_LINKS = 200;

/** Whether a value from the browser is a list of at most `max` uuids. */
export function isUuidList(value: unknown, max: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= max &&
    value.every((item) => typeof item === "string" && UUID.test(item))
  );
}

export function isEntityRefList(value: unknown): value is EntityRef[] {
  return Array.isArray(value) && value.length <= MAX_DRAFT_LINKS && value.every(isEntityRef);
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

/** An Attempt's view: the second stage of its Problem's sheet (GLOSSARY.md, Attempt view). */
export const ATTEMPT_HREF = (problemId: string, attemptId: string) =>
  `${ENTITY_HREF.problem(problemId)}&attempt=${attemptId}`;

/**
 * Templates, patterns and Library items once had a page each. Bookmarks to those open the Editor
 * or the Library sheet (a template's old address used its slug, which still resolves). Temporary: browsers keep a permanent redirect
 * for good. They run before the proxy, so a signed-out visitor keeps the target through login.
 */
export const LEGACY_REDIRECTS = [
  { source: "/templates/:ref", destination: "/templates?template=:ref", permanent: false },
  { source: "/patterns/:ref", destination: "/patterns?pattern=:ref", permanent: false },
  // A Library item's page became the sheet over the Library list.
  { source: "/library/:slug", destination: "/library?item=:slug", permanent: false },
];
