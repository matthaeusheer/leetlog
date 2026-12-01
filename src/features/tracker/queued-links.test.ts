import { describe, expect, it } from "vitest";
import { queuedLinksDue } from "./queued-links";
import { blankAttempt, blankProblem, type TrackerState } from "./tracker-state";

const now = "2026-12-01T00:00:00.000Z";
const problem = blankProblem({ id: "p1", name: "Two Sum", now });
const attempt = blankAttempt({ id: "a1", problemId: "p1", date: "2026-12-01", now });
const links = [{ kind: "template" as const, id: "t1", title: "Hash map" }];
const queue = new Map([["p1", links]]);

const state = (over: Partial<TrackerState>): TrackerState => ({
  problems: [problem],
  attempts: [attempt],
  draft: null,
  unsaved: [],
  ...over,
});

describe("queuedLinksDue", () => {
  it("waits while the new Problem is not saved yet", () => {
    for (const status of ["untouched", "saving", "failed", "unknown"] as const) {
      const unsaved = [{ problem, attempt, newProblem: true, status }];
      expect(queuedLinksDue(queue, state({ unsaved }))).toEqual({ send: [], drop: [] });
    }
  });

  it("sends once the Problem is saved", () => {
    expect(queuedLinksDue(queue, state({}))).toEqual({ send: ["p1"], drop: [] });
  });

  it("drops the links of a Problem that was discarded", () => {
    expect(queuedLinksDue(queue, state({ problems: [], attempts: [] }))).toEqual({
      send: [],
      drop: ["p1"],
    });
  });
});
