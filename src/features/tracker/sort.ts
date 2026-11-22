/**
 * The Tracker's Sort order and its URL form: `?sort=topic` ascending, `?sort=-topic` descending,
 * no parameter for the default (newest first).
 */

export const SORT_KEYS = [
  "name",
  "topic",
  "difficulty",
  "solvedBefore",
  "date",
  "time",
  "redo",
  "solved",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type Sort = { key: SortKey; desc: boolean };

export const DEFAULT_SORT: Sort = { key: "date", desc: true };

export function isDefaultSort(sort: Sort) {
  return sort.key === DEFAULT_SORT.key && sort.desc === DEFAULT_SORT.desc;
}

export function parseSort(value: string | null): Sort {
  const desc = value?.startsWith("-") ?? false;
  const name = value?.slice(desc ? 1 : 0);
  const key = SORT_KEYS.find((candidate) => candidate === name);
  return key ? { key, desc } : DEFAULT_SORT;
}

export function formatSort(sort: Sort): string | null {
  return isDefaultSort(sort) ? null : `${sort.desc ? "-" : ""}${sort.key}`;
}

/** A click on a column: its first direction, then the other one, then the default order again. */
export function nextSort(current: Sort, key: SortKey): Sort {
  // Dates start with the newest, everything else ascending.
  const first = { key, desc: key === "date" };
  if (current.key !== key) return first;
  return current.desc === first.desc ? { key, desc: !first.desc } : DEFAULT_SORT;
}
