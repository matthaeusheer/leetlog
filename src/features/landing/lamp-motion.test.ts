import { describe, expect, it } from "vitest";
import { lampTarget } from "./lamp-motion";

const still = { pointer: null, scroll: 0, reducedMotion: false };

describe("lampTarget", () => {
  // One sample every 0.25s over 30s of idling.
  const idle = Array.from({ length: 120 }, (_, i) => lampTarget({ ...still, time: i / 4 }));
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);

  it("stays centred with no pointer: only the pointer moves the light", () => {
    for (const lamp of idle) expect([lamp.x, lamp.y]).toEqual([0.5, 0.5]);
  });

  it("breathes only faintly as a whole on its own, never past full", () => {
    const intensities = idle.map((lamp) => lamp.intensity);
    expect(span(intensities)).toBeGreaterThan(0.01);
    expect(span(intensities)).toBeLessThan(0.05);
    expect(Math.max(...intensities)).toBeLessThanOrEqual(1);
  });

  it("leans toward a pointer at the right edge, but never more than 15% of the width", () => {
    for (const time of [0, 3, 7, 11]) {
      const idle = lampTarget({ ...still, time });
      const pointed = lampTarget({ ...still, time, pointer: { x: 1, y: 0.5 } });
      expect(pointed.x).toBeGreaterThan(idle.x + 0.05);
      expect(pointed.x).toBeLessThanOrEqual(0.65);
    }
  });

  it("leans fully once the pointer is a little way off the mark, so direction matters up close", () => {
    const right = lampTarget({ ...still, time: 0, pointer: { x: 0.7, y: 0.5 } });
    const left = lampTarget({ ...still, time: 0, pointer: { x: 0.3, y: 0.5 } });
    expect(right.x).toBeCloseTo(0.65);
    expect(left.x).toBeCloseTo(0.35);
  });

  it("leans less vertically than horizontally", () => {
    const right = lampTarget({ ...still, time: 0, pointer: { x: 1, y: 0.5 } });
    const bottom = lampTarget({ ...still, time: 0, pointer: { x: 0.5, y: 1 } });
    expect(bottom.y - 0.5).toBeGreaterThan(0);
    expect(bottom.y - 0.5).toBeLessThan(right.x - 0.5);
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

  it("glows brighter as the pointer nears the mark, and dimmer far away", () => {
    const idle = lampTarget({ ...still, time: 0 });
    const near = lampTarget({ ...still, time: 0, pointer: { x: 0.52, y: 0.5 } });
    const far = lampTarget({ ...still, time: 0, pointer: { x: 0, y: 1 } });
    expect(near.intensity).toBeGreaterThan(idle.intensity);
    expect(near.intensity).toBeLessThanOrEqual(1);
    expect(far.intensity).toBeLessThan(near.intensity);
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
