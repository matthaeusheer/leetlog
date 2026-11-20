import type { Hue } from "./hues";

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const SOLVE_STATUSES = ["Yes", "With hints", "With solutions", "No"] as const;
export type SolveStatus = (typeof SOLVE_STATUSES)[number];

/** Handover §3 chip colors. */
export const difficultyHue: Record<Difficulty, Hue> = {
  Easy: "green",
  Medium: "amber",
  Hard: "red",
};

export const solveHue: Record<SolveStatus, Hue> = {
  Yes: "green",
  "With hints": "amber",
  "With solutions": "orange",
  No: "violet",
};

export const solvedBeforeHue = { Yes: "amber", No: "violet" } as const satisfies Record<
  string,
  Hue
>;

export function isSolved(status: SolveStatus | null | undefined) {
  return status === "Yes" || status === "With hints" || status === "With solutions";
}

export function isCleanSolve(status: SolveStatus | null | undefined) {
  return status === "Yes";
}
