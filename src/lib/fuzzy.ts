/**
 * Small fuzzy matcher for problem pickers. Every query token must match the
 * title (word prefix > substring > in-order letters > one typo), or the query
 * is a number matching the LeetCode number. Higher score = better.
 */

export type FuzzyCandidate = { title: string; number?: number | null };

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Damerau–Levenshtein distance (adjacent transpositions count as 1), capped. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dist[i][j] = Math.min(dist[i][j], dist[i - 2][j - 2] + 1);
      }
    }
  }
  return dist[a.length][b.length];
}

function isSubsequence(needle: string, haystack: string) {
  let index = 0;
  for (const char of haystack) if (char === needle[index]) index++;
  return index === needle.length;
}

function tokenScore(token: string, title: string, words: string[]): number {
  if (words.some((word) => word === token)) return 12;
  if (words.some((word) => word.startsWith(token))) return 10;
  if (title.includes(token)) return 6;
  if (token.length >= 3 && isSubsequence(token, title.replace(/ /g, ""))) return 2;
  if (token.length >= 4 && words.some((word) => editDistance(token, word, 1) <= 1)) return 3;
  return 0;
}

export function fuzzyScore(query: string, candidate: FuzzyCandidate): number {
  const q = normalize(query);
  if (!q) return 0;
  const title = normalize(candidate.title);
  if (/^\d+$/.test(q) && candidate.number != null) {
    const number = String(candidate.number);
    if (number === q) return 1000;
    if (number.startsWith(q)) return 500 - number.length;
  }
  if (title === q) return 900;
  const words = title.split(" ");
  let score = 0;
  for (const token of q.split(" ")) {
    const value = tokenScore(token, title, words);
    if (value === 0) return 0;
    score += value;
  }
  if (title.startsWith(q)) score += 20;
  return score - title.length / 100;
}

export function fuzzyFilter<T extends FuzzyCandidate>(query: string, items: T[], limit = 8): T[] {
  return items
    .map((item) => ({ item, score: fuzzyScore(query, item) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (a.item.number ?? 1e9) - (b.item.number ?? 1e9))
    .slice(0, limit)
    .map((entry) => entry.item);
}

/** Best match whose title is within `maxDistance` edits of `name` (for imports). */
export function closestTitle<T extends FuzzyCandidate>(name: string, items: T[], maxDistance = 2) {
  const target = normalize(name);
  let best: { item: T; distance: number } | null = null;
  for (const item of items) {
    const distance = editDistance(target, normalize(item.title), maxDistance);
    if (distance <= maxDistance && (!best || distance < best.distance)) best = { item, distance };
  }
  return best?.item ?? null;
}
