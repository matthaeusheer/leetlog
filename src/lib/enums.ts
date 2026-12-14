import { TINT, type Tint } from "./tints";

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const SOLVE_STATUSES = ["Yes", "With hints", "With solutions", "Imported", "No"] as const;
export type SolveStatus = (typeof SOLVE_STATUSES)[number];
/**
 * What a user picks when logging: every status but Imported, which only an Import sets (solved on
 * the site, how is unknown). The Tracker still lets an Imported Attempt be changed.
 */
export type LoggedSolveStatus = Exclude<SolveStatus, "Imported">;
export const LOGGED_SOLVE_STATUSES = SOLVE_STATUSES.filter(
  (status): status is LoggedSolveStatus => status !== "Imported",
);

/** Handover §3: Easy green, Medium amber, Hard red. */
export const difficultyTint: Record<Difficulty, Tint> = {
  Easy: TINT.green,
  Medium: TINT.amber,
  Hard: TINT.red,
};

/** Yes green, With hints amber, With solutions orange, Imported gray, No violet. */
export const solveTint: Record<SolveStatus, Tint> = {
  Yes: TINT.green,
  "With hints": TINT.amber,
  "With solutions": TINT.orange,
  Imported: null,
  No: TINT.violet,
};

export function isSolved(status: SolveStatus | null | undefined) {
  return status === "Yes" || status === "With hints" || status === "With solutions";
}

export function isCleanSolve(status: SolveStatus | null | undefined) {
  return status === "Yes";
}
