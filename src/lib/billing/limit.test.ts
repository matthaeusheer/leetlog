import { describe, expect, it } from "vitest";
import {
  canCreateProblem,
  isLimitError,
  limitNotice,
  limitState,
  NEARING_FROM,
  PROBLEM_LIMIT,
} from "./limit";

describe("limitState", () => {
  it("shows nothing to Pro and Lifetime, whatever the count", () => {
    for (const plan of ["pro", "lifetime"]) {
      for (const count of [0, 19, 20, 35]) {
        expect(limitState(plan, count).kind).toBe("hidden");
      }
    }
  });

  it("shows nothing for a Plan it does not know", () => {
    expect(limitState("mystery", 20).kind).toBe("hidden");
  });

  it("is ok for a Free user well under the Problem limit", () => {
    expect(limitState("free", 0)).toEqual({ kind: "ok", used: 0, limit: PROBLEM_LIMIT });
    expect(limitState("free", NEARING_FROM - 1).kind).toBe("ok");
  });

  it("is nearing from the threshold up to one below the limit", () => {
    expect(NEARING_FROM).toBe(15);
    expect(limitState("free", NEARING_FROM).kind).toBe("nearing");
    expect(limitState("free", PROBLEM_LIMIT - 1).kind).toBe("nearing");
  });

  it("is at the limit at exactly 20", () => {
    expect(limitState("free", 20)).toEqual({ kind: "at-limit", used: 20, limit: 20 });
  });

  it("is lapsed-over-limit for a Free user with more than 20 Problems", () => {
    expect(limitState("free", 21)).toEqual({ kind: "lapsed-over-limit", used: 21, limit: 20 });
    expect(limitState("free", 35).kind).toBe("lapsed-over-limit");
  });
});

describe("limitNotice", () => {
  it("says nothing well under the limit: a bare count reads like paging", () => {
    expect(limitNotice(limitState("free", 0))).toBeNull();
    expect(limitNotice(limitState("free", 14))).toBeNull();
    expect(limitNotice(limitState("pro", 20))).toBeNull();
  });

  it("counts down the problems left once nearing the limit", () => {
    expect(limitNotice(limitState("free", 15))).toBe("5 problems left on Free");
    expect(limitNotice(limitState("free", 19))).toBe("1 problem left on Free");
  });

  it("says when none are left, and by how many a lapsed user is over", () => {
    expect(limitNotice(limitState("free", 20))).toBe("No problems left on Free");
    expect(limitNotice(limitState("free", 23))).toBe(
      "23 problems, Free allows 20. Upgrade to add more",
    );
  });
});

describe("isLimitError", () => {
  it("recognises the database's rejection by message or hint", () => {
    expect(isLimitError({ message: "problem_limit_reached" })).toBe(true);
    expect(isLimitError({ message: "x", hint: "problem_limit_reached" })).toBe(true);
  });
  it("ignores anything else", () => {
    expect(isLimitError(null)).toBe(false);
    expect(isLimitError({ message: "duplicate key" })).toBe(false);
  });
});

describe("canCreateProblem", () => {
  it.each([
    ["free", 0, true],
    ["free", PROBLEM_LIMIT - 1, true],
    ["free", PROBLEM_LIMIT, false],
    ["free", PROBLEM_LIMIT + 5, false],
    ["pro", PROBLEM_LIMIT + 5, true],
    ["lifetime", 100, true],
  ])("for %s with %i Problems is %s", (plan, count, expected) => {
    expect(canCreateProblem(limitState(plan, count))).toBe(expected);
  });
});
