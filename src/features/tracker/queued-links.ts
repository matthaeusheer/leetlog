import type { LinkedEntity } from "@/features/links/queries";
import { ownerOfProblem, type TrackerState } from "./tracker-state";

/**
 * Links picked in the Log sheet for a new Problem, by Problem id: kept until its insert is
 * through, as a link needs both ends stored.
 */
export type QueuedLinks = Map<string, LinkedEntity[]>;

/**
 * Which queued links can be sent now (their Problem is saved) and which to forget (their Problem
 * was discarded with its unsaved attempt). The rest wait, also through a failed insert and its
 * retry.
 */
export function queuedLinksDue(
  queue: QueuedLinks,
  state: TrackerState,
): { send: string[]; drop: string[] } {
  const send: string[] = [];
  const drop: string[] = [];
  for (const problemId of queue.keys()) {
    if (!state.problems.some((problem) => problem.id === problemId)) drop.push(problemId);
    else if (!ownerOfProblem(state, problemId)) send.push(problemId);
  }
  return { send, drop };
}
