import { NEETCODE_150 } from "@/lib/knowledge/neetcode150";
import { LEETCODE_TOTALS, type ProgressGoal } from "./goal";

type Difficulty = keyof typeof LEETCODE_TOTALS;

/** Problems on the NeetCode 150 list by difficulty. */
export const NEETCODE_TOTALS: Record<Difficulty, number> = { Easy: 0, Medium: 0, Hard: 0 };
/** Problems on the NeetCode 150 list by NeetCode topic name. */
export const NEETCODE_TOPIC_TOTALS: Record<string, number> = {};
for (const problem of NEETCODE_150) {
  NEETCODE_TOTALS[problem.difficulty] += 1;
  NEETCODE_TOPIC_TOTALS[problem.topic] = (NEETCODE_TOPIC_TOTALS[problem.topic] ?? 0) + 1;
}

type Solved = {
  difficulty: Difficulty;
  clean: number;
  assisted: number;
  imported?: number;
  total: number;
};

/**
 * The per-difficulty rows measured against the goal in effect. The database
 * only counts the user's own Problems, so the fixed lists (NeetCode 150, all of
 * LeetCode) get their totals here; "logged" is taken as the database counts it.
 */
export function applyGoalTotals<T extends Solved>(rows: T[], goal: ProgressGoal): T[] {
  if (goal === "logged") return rows;
  const totals = goal === "leetcode" ? LEETCODE_TOTALS : NEETCODE_TOTALS;
  return (["Easy", "Medium", "Hard"] as const).map((difficulty) => {
    const row = rows.find((candidate) => candidate.difficulty === difficulty);
    return {
      clean: 0,
      assisted: 0,
      imported: 0,
      ...row,
      difficulty,
      total: totals[difficulty],
    } as T;
  });
}

type TopicRow = { name: string; clean: number; assisted: number; total: number };

/** Topic rows measured against the goal: under NeetCode 150 a default topic's total is its list size. */
export function applyTopicTotals<T extends TopicRow>(topics: T[], goal: ProgressGoal): T[] {
  if (goal !== "neetcode150") return topics;
  return topics.map((topic) => ({
    ...topic,
    total: Math.max(topic.total, NEETCODE_TOPIC_TOTALS[topic.name] ?? 0),
  }));
}
