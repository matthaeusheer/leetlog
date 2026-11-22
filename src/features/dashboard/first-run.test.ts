import { describe, expect, it } from "vitest";
import { isFirstRun } from "./first-run";

describe("isFirstRun", () => {
  it("is true with no Problems and no Attempts", () => {
    expect(isFirstRun({ problemCount: 0, totalAttempts: 0 })).toBe(true);
  });
  it("is false once a Problem exists, even without Attempts", () => {
    expect(isFirstRun({ problemCount: 1, totalAttempts: 0 })).toBe(false);
  });
  it("is false once an Attempt exists", () => {
    expect(isFirstRun({ problemCount: 0, totalAttempts: 1 })).toBe(false);
  });
});
