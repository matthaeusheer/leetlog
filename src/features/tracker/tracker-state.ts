import type { Attempt, Problem } from "@/lib/types";

/** What logging an attempt starts from: the row, and its Problem when that is new too. */
export type DraftStart = { attempt: Attempt; problem: Problem; newProblem: boolean };

/**
 * Where a row stands that the database is not known to have:
 * - `untouched`: nothing entered; forgotten when the draft ends.
 * - `saving`: its insert is under way.
 * - `failed`: has values, the insert failed. Stays until it is saved or deleted.
 * - `unknown`: like failed, but no answer came, so the database may have it.
 */
export type UnsavedStatus = "untouched" | "saving" | "failed" | "unknown";
export type UnsavedRow = DraftStart & { status: UnsavedStatus };

/**
 * `draft` is the one row being logged (docs/adr/0008), as it was at the start: that decides where
 * it is listed. The live values are in the lists. Whether a row is saved is a separate matter:
 * `unsaved` may hold rows that are no longer being logged.
 */
export type TrackerState = {
  problems: Problem[];
  attempts: Attempt[];
  draft: DraftStart | null;
  unsaved: UnsavedRow[];
};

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

export function unsavedRow(state: TrackerState, attemptId: string): UnsavedRow | undefined {
  return state.unsaved.find((row) => row.attempt.id === attemptId);
}

/** The unsaved row that brings this Problem along, when the Problem is not saved either. */
export function ownerOfProblem(state: TrackerState, problemId: string): UnsavedRow | undefined {
  return state.unsaved.find((row) => row.newProblem && row.problem.id === problemId);
}

/**
 * Takes a row out of the Tracker, with its Problem when that is new too. Another unsaved row of the
 * same new Problem brings the Problem along instead.
 */
export function dropRow(state: TrackerState, attemptId: string): TrackerState {
  const row = unsavedRow(state, attemptId);
  const rest: TrackerState = {
    ...state,
    attempts: state.attempts.filter((attempt) => attempt.id !== attemptId),
    unsaved: state.unsaved.filter((item) => item !== row),
    draft: state.draft?.attempt.id === attemptId ? null : state.draft,
  };
  if (!row?.newProblem) return rest;
  const heir = rest.unsaved.find((item) => item.problem.id === row.problem.id);
  return heir
    ? {
        ...rest,
        unsaved: rest.unsaved.map((item) => (item === heir ? { ...item, newProblem: true } : item)),
      }
    : { ...rest, problems: rest.problems.filter((item) => item.id !== row.problem.id) };
}

/** Ends the draft. An untouched row is forgotten; anything else stays, saved or not. */
export function endDraft(state: TrackerState): TrackerState {
  const { draft } = state;
  if (!draft) return state;
  return unsavedRow(state, draft.attempt.id)?.status === "untouched"
    ? dropRow(state, draft.attempt.id)
    : { ...state, draft: null };
}

/** Adds the row to log into; a draft that was open ends first. */
export function startDraft(state: TrackerState, start: DraftStart): TrackerState {
  const base = endDraft(state);
  return {
    problems: start.newProblem ? [...base.problems, start.problem] : base.problems,
    attempts: [...base.attempts, start.attempt],
    draft: start,
    unsaved: [...base.unsaved, { ...start, status: "untouched" }],
  };
}

/** No-op for a row that is gone (deleted meanwhile): it must not come back. */
export function setStatus(
  state: TrackerState,
  attemptId: string,
  status: UnsavedStatus,
): TrackerState {
  return {
    ...state,
    unsaved: state.unsaved.map((row) => (row.attempt.id === attemptId ? { ...row, status } : row)),
  };
}

/** The database has the row now, and its Problem. */
export function markSaved(state: TrackerState, attemptId: string): TrackerState {
  return { ...state, unsaved: state.unsaved.filter((row) => row.attempt.id !== attemptId) };
}

/** Rows kept from an earlier visit (pending-rows.ts) come back with the values they had. */
export function restoreRows(state: TrackerState, rows: DraftStart[]): TrackerState {
  const put = <T extends { id: string }>(items: T[], item: T) => [
    ...items.filter((other) => other.id !== item.id),
    item,
  ];
  const restored = { ...state };
  for (const row of rows) {
    if (unsavedRow(restored, row.attempt.id)) continue;
    const known = restored.problems.some((problem) => problem.id === row.problem.id);
    // Its Problem is gone: deleted on another device, say. Nothing to log an attempt of.
    if (!known && !row.newProblem) continue;
    if (row.newProblem) restored.problems = put(restored.problems, row.problem);
    restored.attempts = put(restored.attempts, row.attempt);
    restored.unsaved = [...restored.unsaved, { ...row, status: "unknown" }];
  }
  return restored;
}
