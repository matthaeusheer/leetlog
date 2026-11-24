import { fuzzyFilter } from "@/lib/fuzzy";
import type { LeetcodeProblem } from "@/lib/knowledge/leetcode-catalog";
import type { Problem } from "@/lib/types";

export type Hit =
  | { kind: "mine"; key: string; title: string; number: number | null; problem: Problem }
  | { kind: "catalog"; key: string; title: string; number: number; entry: LeetcodeProblem };

/**
 * What a typed name or number can log an attempt of: your problems, then LeetCode problems you do
 * not have yet. `custom` is the typed name, when no hit has exactly that name.
 */
export function problemHits(
  query: string,
  problems: Problem[],
  catalog: LeetcodeProblem[],
  limit = 10,
): { mine: Hit[]; catalog: Hit[]; custom: string | null } {
  const typed = query.trim();
  if (!typed) return { mine: [], catalog: [], custom: null };
  const mineNumbers = new Set(problems.map((problem) => problem.leetcode_number).filter(Boolean));
  const mineNames = new Set(problems.map((problem) => problem.name.toLowerCase()));
  const pool: Hit[] = [
    ...problems.map(
      (problem): Hit => ({
        kind: "mine",
        key: `mine:${problem.id}`,
        title: problem.name,
        number: problem.leetcode_number,
        problem,
      }),
    ),
    ...catalog
      .filter(
        (entry) => !mineNumbers.has(entry.number) && !mineNames.has(entry.title.toLowerCase()),
      )
      .map(
        (entry): Hit => ({
          kind: "catalog",
          key: `lc:${entry.number}`,
          title: entry.title,
          number: entry.number,
          entry,
        }),
      ),
  ];
  const hits = fuzzyFilter(typed, pool, limit);
  const exact = hits.some((hit) => hit.title.toLowerCase() === typed.toLowerCase());
  return {
    mine: hits.filter((hit) => hit.kind === "mine"),
    catalog: hits.filter((hit) => hit.kind === "catalog"),
    custom: exact ? null : typed,
  };
}
