import type { Difficulty } from "@/lib/enums";
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import data from "../data/problem-table.json";
import type { ProblemRow, ProblemTable } from "./parse";

const DIFFICULTY: Record<ProblemRow[4], Difficulty> = { E: "Easy", M: "Medium", H: "Hard" };

export const leetcodeUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;
export const neetcodeUrl = (slug: string) => `https://neetcode.io/problems/${slug}/question`;

/** One problem of the table, as facts from either site. */
export type TableProblem = {
  neetcodeSlug: string;
  leetcodeSlug: string;
  name: string;
  number: number | null;
  difficulty: Difficulty;
  topic: string | null;
};

/**
 * The facts a problem page gives. Problems with a LeetCode number link to LeetCode; the others
 * (NeetCode-only) to NeetCode.
 */
export function factsOf(problem: TableProblem, site: ProblemSite): ProblemFacts {
  return {
    site,
    slug: site === "leetcode" ? problem.leetcodeSlug : problem.neetcodeSlug,
    name: problem.name,
    number: problem.number,
    difficulty: problem.difficulty,
    topic: problem.topic,
    url:
      problem.number === null
        ? neetcodeUrl(problem.neetcodeSlug)
        : leetcodeUrl(problem.leetcodeSlug),
  };
}

export function problemTable(table: ProblemTable) {
  const all: TableProblem[] = table.rows.map(([nc, lc, number, name, difficulty, topic]) => ({
    neetcodeSlug: nc,
    leetcodeSlug: lc || nc,
    name,
    number,
    difficulty: DIFFICULTY[difficulty],
    topic: table.topics[topic] ?? null,
  }));
  const byNeetcode = new Map(all.map((problem) => [problem.neetcodeSlug, problem]));
  const byLeetcode = new Map(all.map((problem) => [problem.leetcodeSlug, problem]));
  return {
    all,
    byNeetcodeSlug(slug: string): ProblemFacts | null {
      const problem = byNeetcode.get(slug);
      return problem ? factsOf(problem, "neetcode") : null;
    },
    byLeetcodeSlug(slug: string): ProblemFacts | null {
      const problem = byLeetcode.get(slug);
      return problem ? factsOf(problem, "leetcode") : null;
    },
  };
}

export const PROBLEM_TABLE = problemTable(data as ProblemTable);
