import { describe, expect, it } from "vitest";
import { checkInterviewGoal, GOAL_MAX } from "./goal";

describe("checkInterviewGoal", () => {
  it("keeps one trimmed line", () => {
    expect(checkInterviewGoal("  Ready for a Google-level\n interview  by January ")).toEqual({
      ok: true,
      value: "Ready for a Google-level interview by January",
    });
  });

  it("clears the goal when empty", () => {
    expect(checkInterviewGoal("   ")).toEqual({ ok: true, value: null });
  });

  it("refuses more than the limit", () => {
    expect(checkInterviewGoal("a".repeat(GOAL_MAX)).ok).toBe(true);
    expect(checkInterviewGoal("a".repeat(GOAL_MAX + 1)).ok).toBe(false);
  });
});
