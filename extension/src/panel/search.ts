import { fuzzyFilter } from "@/lib/fuzzy";
import type { TableProblem } from "../problem-table/lookup";
import type { ContextProblem } from "../protocol";

export type Hit =
  | { kind: "mine"; key: string; title: string; number: number | null; problem: ContextProblem }
  | { kind: "table"; key: string; title: string; number: number | null; problem: TableProblem };

const byNumber = (a: Hit, b: Hit) =>
  (a.number ?? Number.POSITIVE_INFINITY) - (b.number ?? Number.POSITIVE_INFINITY);

/**
 * What a name or number can log an Attempt of: the user's Problems, then the problem table's
 * problems they do not have. Nothing typed: all of them, the user's first, each group from #1 up.
 * Typed: the best matches, the user's first; `custom` is the typed name when no hit has exactly it.
 */
export function searchProblems(
  query: string,
  problems: ContextProblem[],
  table: TableProblem[],
  limit = 10,
): { hits: Hit[]; custom: string | null } {
  const numbers = new Set(problems.map((problem) => problem.leetcode_number).filter(Boolean));
  const names = new Set(problems.map((problem) => problem.name.trim().toLowerCase()));
  const mine: Hit[] = problems.map((problem) => ({
    kind: "mine",
    key: `mine:${problem.id}`,
    title: problem.name,
    number: problem.leetcode_number,
    problem,
  }));
  const rest: Hit[] = table
    .filter(
      (entry) =>
        !(entry.number !== null && numbers.has(entry.number)) &&
        !names.has(entry.name.trim().toLowerCase()),
    )
    .map((entry) => ({
      kind: "table",
      key: `table:${entry.neetcodeSlug}`,
      title: entry.name,
      number: entry.number,
      problem: entry,
    }));
  const typed = query.trim();
  if (!typed) return { hits: [...mine.sort(byNumber), ...rest.sort(byNumber)], custom: null };
  const found = fuzzyFilter(typed, [...mine, ...rest], limit);
  const exact = found.some((hit) => hit.title.toLowerCase() === typed.toLowerCase());
  return {
    hits: [
      ...found.filter((hit) => hit.kind === "mine"),
      ...found.filter((hit) => hit.kind === "table"),
    ],
    custom: exact ? null : typed,
  };
}
