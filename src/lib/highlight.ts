export type Segment = { text: string; match: boolean };

/**
 * Splits `text` into segments, marking words that start with any query token
 * (prefix match, case-insensitive), the same rule as the `search` RPC.
 */
export function highlightSegments(text: string, query: string): Segment[] {
  const clean = text.replace(/[⟦⟧\u200b]/g, "");
  const tokens = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!tokens.length) return [{ text: clean, match: false }];
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])((?:${tokens.join("|")})[\\p{L}\\p{N}]*)`, "giu");
  const segments: Segment[] = [];
  let last = 0;
  for (const match of clean.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ text: clean.slice(last, index), match: false });
    segments.push({ text: match[0], match: true });
    last = index + match[0].length;
  }
  if (last < clean.length) segments.push({ text: clean.slice(last), match: false });
  return segments;
}
