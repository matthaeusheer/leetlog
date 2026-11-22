import type { Attempt, Problem } from "@/lib/types";

/** What logging an attempt starts from: the row, and its Problem when that is new too. */
export type DraftStart = { attempt: Attempt; problem: Problem; newProblem: boolean };

/**
 * The Draft attempt (docs/adr/0008): the one row being logged. `attempt` and `problem` are as they
 * were at the start; the live values are in the lists. `saved` once its insert has been sent.
 */
export type Draft = DraftStart & { saved: boolean };

export type TrackerState = { problems: Problem[]; attempts: Attempt[]; draft: Draft | null };

export function blankAttempt(input: {
  id: string;
  problemId: string;
  date: string;
  now: string;
}): Attempt {
  return {
    id: input.id,
    problem_id: input.problemId,
    attempted_on: input.date,
    time_taken_min: null,
    redo_on: null,
    review_on: null,
    solved: null,
    reflection: null,
    created_at: input.now,
    updated_at: input.now,
  };
}

export function blankProblem(input: { id: string; name: string; now: string }): Problem {
  return {
    id: input.id,
    name: input.name,
    leetcode_number: null,
    url: null,
    topic_id: null,
    difficulty: null,
    solved_before: null,
    catalog_position: null,
    created_at: input.now,
    updated_at: input.now,
  };
}

function withoutRow(state: TrackerState, { attempt, problem, newProblem }: DraftStart) {
  return {
    ...state,
    problems: newProblem ? state.problems.filter((item) => item.id !== problem.id) : state.problems,
    attempts: state.attempts.filter((item) => item.id !== attempt.id),
  };
}

/** Ends the draft: one that was never saved is forgotten, with its Problem when that is new. */
export function endDraft(state: TrackerState): TrackerState {
  const { draft } = state;
  if (!draft) return state;
  return { ...(draft.saved ? state : withoutRow(state, draft)), draft: null };
}

/** Adds the row to log into; a draft that was open ends first. */
export function startDraft(state: TrackerState, start: DraftStart): TrackerState {
  const base = endDraft(state);
  return {
    problems: start.newProblem ? [...base.problems, start.problem] : base.problems,
    attempts: [...base.attempts, start.attempt],
    draft: { ...start, saved: false },
  };
}

export function markSaved(state: TrackerState, attemptId: string): TrackerState {
  return state.draft?.attempt.id === attemptId
    ? { ...state, draft: { ...state.draft, saved: true } }
    : state;
}

/**
 * The insert failed: the row is a draft again, with everything typed into it, so it can be retried.
 * If another row is being logged by now, it is dropped instead: there is only one draft.
 */
export function saveFailed(state: TrackerState, failed: DraftStart): TrackerState {
  if (!state.attempts.some((attempt) => attempt.id === failed.attempt.id)) return state;
  if (state.draft && state.draft.attempt.id !== failed.attempt.id) return withoutRow(state, failed);
  return { ...state, draft: { ...failed, saved: false } };
}
