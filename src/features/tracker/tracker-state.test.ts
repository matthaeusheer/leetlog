import { describe, expect, it } from "vitest";
import {
  blankAttempt,
  blankProblem,
  endDraft,
  markSaved,
  saveFailed,
  startDraft,
  type TrackerState,
} from "./tracker-state";

const now = "2026-11-22T10:00:00.000Z";
const known = blankProblem({ id: "p1", name: "Two Sum", now });
const logged = blankAttempt({ id: "a1", problemId: "p1", date: "2026-11-20", now });
const empty: TrackerState = { problems: [known], attempts: [logged], draft: null };

const draftOf = (id: string) => ({
  problem: known,
  attempt: blankAttempt({ id, problemId: "p1", date: "2026-11-22", now }),
  newProblem: false,
});
const draftOfNew = (id: string) => ({
  problem: blankProblem({ id: "p2", name: "Word Ladder", now }),
  attempt: blankAttempt({ id, problemId: "p2", date: "2026-11-22", now }),
  newProblem: true,
});

const attemptIds = (state: TrackerState) => state.attempts.map((attempt) => attempt.id);
const problemIds = (state: TrackerState) => state.problems.map((problem) => problem.id);

describe("logging an attempt of a known Problem", () => {
  it("adds a row that is not saved yet", () => {
    const state = startDraft(empty, draftOf("d1"));
    expect(attemptIds(state)).toEqual(["a1", "d1"]);
    expect(state.draft?.saved).toBe(false);
  });

  it("leaves nothing behind when it ends untouched", () => {
    expect(endDraft(startDraft(empty, draftOf("d1")))).toEqual(empty);
  });

  it("keeps the attempt when it ends saved", () => {
    const state = endDraft(markSaved(startDraft(empty, draftOf("d1")), "d1"));
    expect(attemptIds(state)).toEqual(["a1", "d1"]);
    expect(state.draft).toBeNull();
  });
});

describe("logging an attempt of a new Problem", () => {
  it("forgets the Problem too when it ends untouched", () => {
    expect(endDraft(startDraft(empty, draftOfNew("d1")))).toEqual(empty);
  });

  it("keeps the Problem when it ends saved", () => {
    const state = endDraft(markSaved(startDraft(empty, draftOfNew("d1")), "d1"));
    expect(problemIds(state)).toEqual(["p1", "p2"]);
  });
});

describe("starting another one", () => {
  it("drops an untouched draft and keeps a saved one", () => {
    const dropped = startDraft(startDraft(empty, draftOf("d1")), draftOfNew("d2"));
    expect(attemptIds(dropped)).toEqual(["a1", "d2"]);
    const kept = startDraft(markSaved(startDraft(empty, draftOf("d1")), "d1"), draftOfNew("d2"));
    expect(attemptIds(kept)).toEqual(["a1", "d1", "d2"]);
    expect(kept.draft?.attempt.id).toBe("d2");
  });
});

describe("a save that fails", () => {
  it("makes the row a draft again with what was typed", () => {
    const started = startDraft(empty, draftOf("d1"));
    const draft = started.draft;
    if (!draft) throw new Error("no draft");
    const typed = {
      ...markSaved(started, "d1"),
      attempts: started.attempts.map((attempt) =>
        attempt.id === "d1" ? { ...attempt, time_taken_min: 25 } : attempt,
      ),
    };
    for (const state of [saveFailed(typed, draft), saveFailed(endDraft(typed), draft)]) {
      expect(state.draft?.saved).toBe(false);
      expect(state.attempts[1].time_taken_min).toBe(25);
    }
  });

  it("drops the row when the user is already logging another one", () => {
    const started = startDraft(empty, draftOfNew("d1"));
    const draft = started.draft;
    if (!draft) throw new Error("no draft");
    const next = startDraft(markSaved(started, "d1"), draftOf("d2"));
    const state = saveFailed(next, draft);
    expect(attemptIds(state)).toEqual(["a1", "d2"]);
    expect(problemIds(state)).toEqual(["p1"]);
    expect(state.draft?.attempt.id).toBe("d2");
  });

  it("does not bring back a row that was deleted meanwhile", () => {
    const started = startDraft(empty, draftOf("d1"));
    const draft = started.draft;
    if (!draft) throw new Error("no draft");
    expect(saveFailed(empty, draft)).toEqual(empty);
  });
});
