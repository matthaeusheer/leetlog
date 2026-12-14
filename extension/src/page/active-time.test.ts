import { describe, expect, it } from "vitest";
import { startClock, takeSeconds, turned } from "./active-time";

const s = (seconds: number) => seconds * 1000;

describe("Active time", () => {
  it("counts only while the tab is visible", () => {
    let clock = startClock(true, s(0));
    clock = turned(clock, false, s(30)); // 30 s visible
    clock = turned(clock, true, s(300)); // 270 s hidden
    const [seconds] = takeSeconds(clock, s(345)); // 45 s visible
    expect(seconds).toBe(75);
  });

  it("starts at zero in a hidden tab", () => {
    const clock = startClock(false, s(0));
    expect(takeSeconds(clock, s(600))[0]).toBe(0);
    expect(takeSeconds(turned(clock, true, s(600)), s(610))[0]).toBe(10);
  });

  it("hands out each second once, carrying parts of a second", () => {
    let clock = startClock(true, 0);
    let seconds: number;
    [seconds, clock] = takeSeconds(clock, 1500);
    expect(seconds).toBe(1);
    [seconds, clock] = takeSeconds(clock, 2600);
    expect(seconds).toBe(1);
    [seconds, clock] = takeSeconds(turned(clock, false, 3000), 9000);
    expect(seconds).toBe(1);
  });

  it("ignores a repeated visibility change", () => {
    let clock = startClock(true, s(0));
    clock = turned(clock, true, s(10));
    expect(takeSeconds(clock, s(20))[0]).toBe(20);
    clock = turned(turned(startClock(true, 0), false, s(5)), false, s(9));
    expect(takeSeconds(clock, s(20))[0]).toBe(5);
  });
});
