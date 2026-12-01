/** The Clear item's value: found only by its keywords, after every option. */
export const CLEAR_VALUE = "__clear";

/**
 * Ranks a dropdown option for what was typed (cmdk's `filter`): the label's start first, then a
 * word's start, then anywhere in it, then a keyword's start; 0 hides it.
 */
export function chipFilter(value: string, search: string, keywords: string[] = []): number {
  const label = value.toLowerCase();
  const query = search.trim().toLowerCase();
  if (value === CLEAR_VALUE) {
    return keywords.some((keyword) => keyword.toLowerCase().startsWith(query)) ? 0.25 : 0;
  }
  if (label.startsWith(query)) return 1;
  if (label.split(/[\s&/-]+/).some((word) => word.startsWith(query))) return 0.75;
  if (label.includes(query)) return 0.5;
  if (keywords.some((keyword) => keyword.toLowerCase().startsWith(query))) return 0.25;
  return 0;
}

type KeyLike = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">;

/**
 * The character a key types into a focused dropdown's search, or null: only a letter or digit,
 * so Space, Enter, arrows, `/` and Cmd/Ctrl shortcuts keep their meaning. AltGr (Ctrl+Alt) and
 * Option still type letters.
 */
export function typeAheadKey(event: KeyLike): string | null {
  if (event.metaKey || (event.ctrlKey && !event.altKey)) return null;
  return /^[\p{L}\p{N}]$/u.test(event.key) ? event.key : null;
}
