import type { ProblemGroup } from "./grouping";

/** The row `/tracker?highlight=<problemId>` points at: its Problem, scrolled to at its newest Attempt. */
export type HighlightTarget = { problemId: string; attemptId: string };

/** A listed Problem's target; `null` (nothing happens) for an unknown or missing id. */
export function highlightTarget(
  groups: readonly ProblemGroup[],
  problemId: string | null,
): HighlightTarget | null {
  if (!problemId) return null;
  const attemptId = groups.find((group) => group.problem.id === problemId)?.attempts.at(-1)?.id;
  return attemptId ? { problemId, attemptId } : null;
}
