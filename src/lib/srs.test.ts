import { describe, expect, it } from "vitest";
import { LADDER, nextInterval } from "./srs";

describe("interval ladder", () => {
  it("climbs 1 → 3 → 7 → 21 → 60 on Got it", () => {
    const seen: number[] = [];
    let interval = 1;
    for (let step = 0; step < 5; step++) {
      interval = nextInterval(interval, true);
      seen.push(interval);
    }
    expect(seen).toEqual([3, 7, 21, 60, 60]);
  });

  it("resets to 1 on Again from any rung", () => {
    for (const rung of LADDER) expect(nextInterval(rung, false)).toBe(1);
  });

  it("snaps off-ladder values to the next rung", () => {
    expect(nextInterval(5, true)).toBe(7);
    expect(nextInterval(100, true)).toBe(60);
  });
});
