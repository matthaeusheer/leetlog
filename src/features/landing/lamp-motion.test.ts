import { describe, expect, it } from "vitest";
import { lampClock, lampTarget } from "./lamp-motion";

describe("lampClock", () => {
  it("runs the lamp one and a half times as fast as the wall clock", () => {
    expect(lampClock(0)).toBe(0);
    expect(lampClock(2000)).toBeCloseTo(3, 9);
  });
});

const still = { pointer: null, scroll: 0, reducedMotion: false };

describe("lampTarget", () => {
  // One sample every 0.25s over 30s of idling.
  const idle = Array.from({ length: 120 }, (_, i) => lampTarget({ ...still, time: i / 4 }));
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);

  it("stays centred with no pointer: only the pointer moves the light", () => {
    for (const lamp of idle) expect([lamp.x, lamp.y]).toEqual([0.5, 0.5]);
  });

  it("breathes visibly but gently as a whole on its own, never past full", () => {
    const intensities = idle.map((lamp) => lamp.intensity);
    expect(span(intensities)).toBeGreaterThan(0.11);
    expect(span(intensities)).toBeLessThan(0.16);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1);
  });

  it("leans toward a pointer near the mark, at most 15% of the width", () => {
    const right = lampTarget({ ...still, time: 0, pointer: { x: 0.65, y: 0.5 } });
    const left = lampTarget({ ...still, time: 0, pointer: { x: 0.35, y: 0.5 } });
    expect(right.x).toBeGreaterThan(0.55);
    expect(right.x).toBeLessThanOrEqual(0.65);
    expect(left.x).toBeLessThan(0.45);
    expect(left.x).toBeGreaterThanOrEqual(0.35);
  });

  it("leans less vertically than horizontally", () => {
    const right = lampTarget({ ...still, time: 0, pointer: { x: 0.65, y: 0.5 } });
    const below = lampTarget({ ...still, time: 0, pointer: { x: 0.5, y: 0.65 } });
    expect(below.y - 0.5).toBeGreaterThan(0);
    expect(below.y - 0.5).toBeLessThan(right.x - 0.5);
  });

  it("eases back to the default light as the pointer moves far from the mark", () => {
    const leans = [0.65, 0.75, 0.85, 1].map(
      (x) => lampTarget({ ...still, time: 0, pointer: { x, y: 0.5 } }).x - 0.5,
    );
    for (let i = 1; i < leans.length; i++) expect(leans[i]).toBeLessThan(leans[i - 1]);
    const corner = lampTarget({ ...still, time: 0, pointer: { x: 0, y: 1 } });
    const none = lampTarget({ ...still, time: 0 });
    expect(corner.x).toBeCloseTo(none.x, 2);
    expect(corner.y).toBeCloseTo(none.y, 2);
    expect(corner.intensity).toBeCloseTo(none.intensity, 2);
  });

  it("returns to the centre and dims once scrolled past the hero", () => {
    const top = lampTarget({ ...still, time: 5, pointer: { x: 1, y: 1 } });
    const past = lampTarget({ ...still, time: 5, pointer: { x: 1, y: 1 }, scroll: 1 });
    expect(past).toEqual({ x: 0.5, y: 0.5, intensity: expect.any(Number) });
    expect(past.intensity).toBeLessThan(top.intensity);
  });

  it("dims gradually while scrolling", () => {
    const intensities = [0, 0.25, 0.5, 0.75, 1].map(
      (scroll) => lampTarget({ ...still, time: 0, scroll }).intensity,
    );
    for (let i = 1; i < intensities.length; i++)
      expect(intensities[i]).toBeLessThan(intensities[i - 1]);
  });

  it("glows brighter as the pointer nears the mark", () => {
    const idle = lampTarget({ ...still, time: 0 });
    const near = lampTarget({ ...still, time: 0, pointer: { x: 0.52, y: 0.5 } });
    expect(near.intensity).toBeGreaterThan(idle.intensity);
    expect(near.intensity).toBeLessThanOrEqual(1);
  });

  it("stays fixed at the centre, fully lit, under reduced motion", () => {
    for (const input of [
      { time: 0, pointer: null, scroll: 0 },
      { time: 9, pointer: { x: 1, y: 0 }, scroll: 0 },
      { time: 4, pointer: { x: 0, y: 1 }, scroll: 1 },
    ])
      expect(lampTarget({ ...input, reducedMotion: true })).toEqual({
        x: 0.5,
        y: 0.5,
        intensity: 1,
      });
  });
});
