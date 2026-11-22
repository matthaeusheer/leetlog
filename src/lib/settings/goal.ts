export const PROGRESS_GOALS = ["neetcode150", "logged", "leetcode"] as const;
export type ProgressGoal = (typeof PROGRESS_GOALS)[number];

export const GOAL_LABEL: Record<ProgressGoal, string> = {
  neetcode150: "NeetCode 150",
  logged: "My problems",
  leetcode: "All LeetCode problems",
};

export const GOAL_DESCRIPTION: Record<ProgressGoal, string> = {
  neetcode150: "Solved out of the 150 problems on the NeetCode 150 list.",
  logged: "Solved out of the Problems you have logged.",
  leetcode: "Solved out of every problem on LeetCode.",
};

export function parseGoal(value: unknown): ProgressGoal | null {
  return PROGRESS_GOALS.find((goal) => goal === value) ?? null;
}

/**
 * Problems on LeetCode by difficulty, for the "All LeetCode problems" goal.
 * Rounded down: LeetCode grows weekly, so refresh these now and then.
 */
export const LEETCODE_TOTALS = { Easy: 900, Medium: 1900, Hard: 850 } as const;

type Solved = {
  difficulty: keyof typeof LEETCODE_TOTALS;
  clean: number;
  assisted: number;
  total: number;
};

/**
 * The per-difficulty rows measured against the goal in effect. Only the
 * LeetCode goal needs the app: the database counts it against logged Problems
 * and the totals come from `LEETCODE_TOTALS`.
 */
export function applyGoalTotals<T extends Solved>(rows: T[], goal: ProgressGoal): T[] {
  if (goal !== "leetcode") return rows;
  return (["Easy", "Medium", "Hard"] as const).map((difficulty) => {
    const row = rows.find((candidate) => candidate.difficulty === difficulty);
    return { clean: 0, assisted: 0, ...row, difficulty, total: LEETCODE_TOTALS[difficulty] } as T;
  });
}

const GOAL_CAPTION: Record<ProgressGoal, string> = {
  neetcode150: "of NeetCode 150",
  logged: "of your logged problems",
  leetcode: "of all LeetCode problems",
};

/** The label under the dashboard wheel's "solved", lower case so the two read as one sentence. */
export function goalCaption(goal: ProgressGoal): string {
  return GOAL_CAPTION[goal];
}
