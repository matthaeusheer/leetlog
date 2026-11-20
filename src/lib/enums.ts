import { TINT, type Tint } from "./tints";

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const SOLVE_STATUSES = ["Yes", "With hints", "With solutions", "No"] as const;
export type SolveStatus = (typeof SOLVE_STATUSES)[number];

/** Handover §3: Easy green, Medium amber, Hard red. */
export const difficultyTint: Record<Difficulty, Tint> = {
  Easy: TINT.green,
  Medium: TINT.amber,
  Hard: TINT.red,
};

/** Yes green, With hints amber, With solutions orange, No violet. */
export const solveTint: Record<SolveStatus, Tint> = {
  Yes: TINT.green,
  "With hints": TINT.amber,
  "With solutions": TINT.orange,
  No: TINT.violet,
};

export function isSolved(status: SolveStatus | null | undefined) {
  return status === "Yes" || status === "With hints" || status === "With solutions";
}

export function isCleanSolve(status: SolveStatus | null | undefined) {
  return status === "Yes";
}
