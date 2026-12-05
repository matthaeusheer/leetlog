import type { ProblemGroup } from "./grouping";

/** The row `/tracker?highlight=<problemId>&attempt=<attemptId>` points at, scrolled to and highlighted. */
export type HighlightTarget = { problemId: string; attemptId: string };

/**
 * A listed Problem's target: the named Attempt if it is one of the Problem's, else its newest
 * (a link without `attempt`). `null` (nothing happens) for an unknown or missing Problem.
 */
export function highlightTarget(
  groups: readonly ProblemGroup[],
  problemId: string | null,
  attemptId: string | null = null,
): HighlightTarget | null {
  if (!problemId) return null;
  const attempts = groups.find((group) => group.problem.id === problemId)?.attempts ?? [];
  const attempt = attempts.find((candidate) => candidate.id === attemptId) ?? attempts.at(-1);
  return attempt ? { problemId, attemptId: attempt.id } : null;
}
