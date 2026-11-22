/** The query parameter that names the item open in the Editor; the Overview's path is its kind's. */
export type EditorKind = "template" | "pattern";

/** Open in the Editor, but not stored yet. Cannot be a slug or an id. */
export const NEW_ENTRY = "+new";

/** The item open in the Editor: an id (or an old template slug), `NEW_ENTRY`, or null. */
export function readEditor(search: URLSearchParams, kind: EditorKind): string | null {
  if (search.has("new")) return NEW_ENTRY;
  return search.get(kind) || null;
}

/** The query string ("" or "?...") with `target` open, everything else on the page kept. */
export function withEditor(search: string, kind: EditorKind, target: string | null): string {
  const params = new URLSearchParams(search);
  params.delete("new");
  params.delete(kind);
  // Old links to an item's page could carry `?edit=1`; the redirect keeps it.
  params.delete("edit");
  if (target === NEW_ENTRY) params.set("new", "1");
  else if (target) params.set(kind, target);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Whether a form's content is unchanged; an emptied field counts as never filled. */
export function sameDraft(a: unknown, b: unknown): boolean {
  const text = (value: unknown) =>
    JSON.stringify(value, (_key, part) => (part === null ? "" : part));
  return text(a) === text(b);
}

export function findEntry<T extends { id: string; slug?: string | null }>(
  entries: T[],
  target: string | null,
): T | null {
  return (
    entries.find((entry) => entry.id === target) ??
    entries.find((entry) => Boolean(entry.slug) && entry.slug === target) ??
    null
  );
}
