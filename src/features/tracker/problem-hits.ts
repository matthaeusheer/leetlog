import { fuzzyFilter } from "@/lib/fuzzy";
import type { LeetcodeProblem } from "@/lib/knowledge/leetcode-catalog";
import type { Problem } from "@/lib/types";

export type Hit =
  | { kind: "mine"; key: string; title: string; number: number | null; problem: Problem }
  | { kind: "catalog"; key: string; title: string; number: number; entry: LeetcodeProblem };

const mineHit = (problem: Problem): Hit => ({
  kind: "mine",
  key: `mine:${problem.id}`,
  title: problem.name,
  number: problem.leetcode_number,
  problem,
});

const catalogHit = (entry: LeetcodeProblem): Hit => ({
  kind: "catalog",
  key: `lc:${entry.number}`,
  title: entry.title,
  number: entry.number,
  entry,
});

/** By LeetCode number from #1 up; no number (a custom problem) last. */
const byNumber = (a: Hit, b: Hit) =>
  (a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY);

/**
 * What a name or number can log an attempt of: your problems, and LeetCode problems you do not
 * have yet. Nothing typed (`browsing`): every one of them, from #1 up, yours in place of their
 * LeetCode entry and your custom problems last. Typed: the best matches, yours first; `custom` is
 * the typed name, when no hit has exactly that name.
 */
export function problemHits(
  query: string,
  problems: Problem[],
  catalog: LeetcodeProblem[],
  limit = 10,
): { browsing: boolean; hits: Hit[]; custom: string | null } {
  const typed = query.trim();
  const mineNumbers = new Set(problems.map((problem) => problem.leetcode_number).filter(Boolean));
  const mineNames = new Set(problems.map((problem) => problem.name.toLowerCase()));
  const pool = [
    ...problems.map(mineHit),
    ...catalog
      .filter(
        (entry) => !mineNumbers.has(entry.number) && !mineNames.has(entry.title.toLowerCase()),
      )
      .map(catalogHit),
  ];
  if (!typed) return { browsing: true, hits: pool.sort(byNumber), custom: null };
  const found = fuzzyFilter(typed, pool, limit);
  const exact = found.some((hit) => hit.title.toLowerCase() === typed.toLowerCase());
  return {
    browsing: false,
    hits: [
      ...found.filter((hit) => hit.kind === "mine"),
      ...found.filter((hit) => hit.kind === "catalog"),
    ],
    custom: exact ? null : typed,
  };
}
