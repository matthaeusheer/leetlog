import { describe, expect, it } from "vitest";
import { type AssessmentRow, assessmentState } from "./state";

const report = {
  v: 1,
  summary: "Good.",
  topics: [],
  focus: [],
  next: [1, 2, 3].map((number) => ({
    number,
    name: `P${number}`,
    difficulty: "Easy",
    topic: "Arrays",
    why: "w",
  })),
  changes: [],
};

const row = (patch: Partial<AssessmentRow>): AssessmentRow => ({
  id: "a",
  status: "done",
  requested_at: "2026-12-01T10:00:00Z",
  started_at: "2026-12-01T10:01:00Z",
  finished_at: "2026-12-01T10:03:00Z",
  error: null,
  report,
  model: "claude-test",
  goal: null,
  ...patch,
});

describe("assessmentState", () => {
  it("is empty for an Assessment user on the first visit", () => {
    expect(assessmentState(null, null)).toEqual({
      allowed: true,
      latest: null,
      open: null,
      lastFailure: null,
    });
  });

  it("shows the latest done Assessment with its parsed report", () => {
    const done = row({});
    expect(assessmentState(done, done)).toEqual({
      allowed: true,
      latest: {
        id: "a",
        finishedAt: "2026-12-01T10:03:00Z",
        model: "claude-test",
        goal: null,
        report,
      },
      open: null,
      lastFailure: null,
    });
  });

  it("keeps a report it cannot read as null, so the card can say so", () => {
    const done = row({ report: { v: 2 } });
    expect(assessmentState(done, done).latest?.report).toBeNull();
  });

  it("reports an open request with its status and time", () => {
    const open = row({
      id: "b",
      status: "running",
      requested_at: "2026-12-02T09:00:00Z",
      started_at: "2026-12-02T09:01:00Z",
      finished_at: null,
      report: null,
    });
    const state = assessmentState(row({}), open);
    expect(state.open).toEqual({
      status: "running",
      requestedAt: "2026-12-02T09:00:00Z",
      startedAt: "2026-12-02T09:01:00Z",
    });
    expect(state.latest?.id).toBe("a");
  });

  it("reports a failure newer than the latest done Assessment", () => {
    const failed = row({
      id: "b",
      status: "failed",
      requested_at: "2026-12-02T09:00:00Z",
      started_at: null,
      finished_at: "2026-12-02T09:15:00Z",
      error: "timeout",
      report: null,
    });
    expect(assessmentState(row({}), failed).lastFailure).toEqual({
      error: "timeout",
      startedAt: null,
      finishedAt: "2026-12-02T09:15:00Z",
    });
    expect(assessmentState(null, failed).lastFailure?.error).toBe("timeout");
  });
});
