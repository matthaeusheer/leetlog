import { describe, expect, it } from "vitest";
import { breath, HERO_TEMPO, lampClock } from "./lamp-glow";

describe("lampClock", () => {
  it("runs the lamp one and a half times as fast as the wall clock", () => {
    expect(lampClock(0)).toBe(0);
    expect(lampClock(2000)).toBeCloseTo(3, 9);
  });

  it("runs the landing hero's lamp twice that pace", () => {
    expect(lampClock(2000, HERO_TEMPO)).toBeCloseTo(6, 9);
  });
});

describe("breath", () => {
  it("breathes between 80% and full, starting low", () => {
    const run = Array.from({ length: 400 }, (_, i) => breath(i / 10));
    expect(Math.min(...run)).toBeGreaterThanOrEqual(0.8);
    expect(Math.max(...run)).toBeLessThanOrEqual(1);
    expect(breath(0)).toBeLessThan(0.9);
  });
});
