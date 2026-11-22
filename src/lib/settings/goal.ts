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

/** The goal in effect: a missing or unknown setting means NeetCode 150, the default. */
export function resolveGoal(value: unknown): ProgressGoal {
  return parseGoal(value) ?? "neetcode150";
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
