import { describe, expect, it } from "vitest";
import { sheetStage } from "./sheet-stage";
import { blankAttempt, blankProblem } from "./tracker-state";

const now = "2026-03-01T10:00:00Z";
const twoSum = blankProblem({ id: "p1", name: "Two Sum", now });
const first = blankAttempt({ id: "a1", problemId: "p1", date: "2026-03-01", now });
const state = { problems: [twoSum], attempts: [first], unsaved: [] };

describe("sheetStage", () => {
  it("opens the Attempt view for a Problem's saved Attempt", () => {
    expect(sheetStage({ problem: "p1", attempt: "a1", highlight: null }, state)).toEqual({
      stage: "attempt",
      problem: twoSum,
      attempt: first,
    });
  });

  it("stays on the Problem for an Attempt of another Problem", () => {
    const other = blankAttempt({ id: "a2", problemId: "p2", date: "2026-03-02", now });
    const withOther = { ...state, attempts: [first, other] };
    expect(sheetStage({ problem: "p1", attempt: "a2", highlight: null }, withOther)).toEqual({
      stage: "problem",
      problem: twoSum,
    });
  });

  it("stays on the Problem for an Attempt that is not saved", () => {
    const unsaved = [
      { attempt: first, problem: twoSum, newProblem: false, status: "failed" as const },
    ];
    expect(
      sheetStage({ problem: "p1", attempt: "a1", highlight: null }, { ...state, unsaved }).stage,
    ).toBe("problem");
  });

  it("leaves the attempt of a highlight link to the highlight", () => {
    expect(sheetStage({ problem: "p1", attempt: "a1", highlight: "p1" }, state).stage).toBe(
      "problem",
    );
  });

  it("is closed without a known Problem", () => {
    expect(sheetStage({ problem: null, attempt: "a1", highlight: null }, state)).toEqual({
      stage: "closed",
    });
    expect(sheetStage({ problem: "gone", attempt: null, highlight: null }, state).stage).toBe(
      "closed",
    );
  });
});
