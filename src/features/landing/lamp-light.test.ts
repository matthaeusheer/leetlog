import { describe, expect, it } from "vitest";
import { lightAt } from "./lamp-light";
import { lampTarget } from "./lamp-motion";

// Known-good values recorded from the hero lamp before its shimmer and breath moved to
// lib/lamp-glow.ts (shared with the Spotlight): the hero must not change by a pixel.
describe("the hero lamp's light", () => {
  it("is exactly what it was before the shimmer was shared", () => {
    const samples = [
      lightAt(0, 0, 0, 0, 1, 0),
      lightAt(-5.5, 3, 0.1, -0.05, 0.8, 1.7),
      lightAt(9, -4, -0.15, 0.08, 0.6, 12.3),
      lightAt(2, 7.2, 0, 0, 1, 40.25),
    ];
    expect(samples).toEqual([
      { glow: 0.3339025381473861, cells: 0.9825036188462083 },
      { glow: 0.5819933810924869, cells: 0.4311529715423487 },
      { glow: 0.06086615243527594, cells: 0.20427706623156247 },
      { glow: 1, cells: 0.4634701019809546 },
    ]);
  });

  it("breathes exactly as before the breath was shared", () => {
    const still = { pointer: null, scroll: 0, reducedMotion: false };
    expect([0, 0.7, 3.3, 17.9].map((time) => lampTarget({ ...still, time }).intensity)).toEqual([
      0.6115611875746211, 0.6203318196141883, 0.6474922453271462, 0.6482882545932143,
    ]);
  });
});
