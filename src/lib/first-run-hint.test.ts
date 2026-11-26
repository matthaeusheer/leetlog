import { describe, expect, it } from "vitest";
import { showFirstRunHint } from "./first-run-hint";

describe("showFirstRunHint", () => {
  it("shows while the user has no saved Problem", () => {
    expect(showFirstRunHint({ problemCount: 0, demo: false })).toBe(true);
  });
  it("is gone once a Problem is saved", () => {
    expect(showFirstRunHint({ problemCount: 1, demo: false })).toBe(false);
  });
  it("never shows in the Demo", () => {
    expect(showFirstRunHint({ problemCount: 0, demo: true })).toBe(false);
  });
});
