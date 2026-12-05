import type { Difficulty } from "@/lib/enums";

export const PROBLEM_SITES = ["leetcode", "neetcode"] as const;
export type ProblemSite = (typeof PROBLEM_SITES)[number];

/** What a problem page tells about its problem (docs/specs/browser-extension-grill.md). */
export type ProblemFacts = {
  site: ProblemSite;
  slug: string;
  name: string;
  number: number | null;
  difficulty: Difficulty | null;
  /** A Topic name (NeetCode's topics are LeetLog's default Topics). */
  topic: string | null;
  url: string;
};

type Candidate = { id: string; name: string; leetcode_number: number | null };

/** The user's Problem these facts are about: same LeetCode number, else same name (case-insensitive, trimmed). */
export function matchProblem<P extends Candidate>(
  facts: Pick<ProblemFacts, "name" | "number">,
  problems: P[],
): P | null {
  if (facts.number !== null) {
    const byNumber = problems.find((problem) => problem.leetcode_number === facts.number);
    if (byNumber) return byNumber;
  }
  const name = facts.name.trim().toLowerCase();
  return problems.find((problem) => problem.name.trim().toLowerCase() === name) ?? null;
}
