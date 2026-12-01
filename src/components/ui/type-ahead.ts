/**
 * Ranks a dropdown option for what was typed (cmdk's `filter`): the label's start first, then a
 * word's start, then anywhere in it, then a keyword's start; 0 hides it.
 */
export function chipFilter(value: string, search: string, keywords: string[] = []): number {
  const label = value.toLowerCase();
  const query = search.trim().toLowerCase();
  if (label.startsWith(query)) return 1;
  if (label.split(/[\s&/-]+/).some((word) => word.startsWith(query))) return 0.75;
  if (label.includes(query)) return 0.5;
  if (keywords.some((keyword) => keyword.toLowerCase().startsWith(query))) return 0.25;
  return 0;
}

type KeyLike = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">;

/**
 * The character a key types into a focused dropdown's search, or null: only a letter or digit
 * without Ctrl, Cmd or Alt, so Space, Enter, arrows, `/` and shortcuts keep their meaning.
 */
export function typeAheadKey(event: KeyLike): string | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  return /^[\p{L}\p{N}]$/u.test(event.key) ? event.key : null;
}
