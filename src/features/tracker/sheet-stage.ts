import type { Attempt, Problem } from "@/lib/types";
import type { TrackerState } from "./tracker-state";

/** The URL params that decide the problem sheet: `?problem=`, `?attempt=` and `?highlight=`. */
export type SheetParams = {
  problem: string | null;
  attempt: string | null;
  highlight: string | null;
};

/** What the problem sheet shows: nothing, a Problem, or one of its Attempts (the Attempt view). */
export type SheetStage =
  | { stage: "closed" }
  | { stage: "problem"; problem: Problem }
  | { stage: "attempt"; problem: Problem; attempt: Attempt };

/**
 * The stage `?problem=<id>&attempt=<id>` asks for. Only a saved Attempt of that Problem has an
 * Attempt view (one not saved is edited in its row); any other `attempt` leaves the Problem open.
 * With `highlight`, `attempt` names the row to highlight (tracker-view.tsx), not a view.
 */
export function sheetStage(
  params: SheetParams,
  state: Pick<TrackerState, "problems" | "attempts" | "unsaved">,
): SheetStage {
  const problem = state.problems.find((item) => item.id === params.problem);
  if (!problem) return { stage: "closed" };
  const attempt = params.highlight
    ? undefined
    : state.attempts.find((item) => item.id === params.attempt && item.problem_id === problem.id);
  const unsaved = state.unsaved.some((row) => row.attempt.id === attempt?.id);
  if (!attempt || unsaved) return { stage: "problem", problem };
  return { stage: "attempt", problem, attempt };
}
