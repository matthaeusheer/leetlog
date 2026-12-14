import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { keyIndex, nextIndex, SHOWCASE_QUOTE, SHOWCASE_VIEWS } from "./showcase-data";

describe("showcase", () => {
  it("shows the Dashboard, Tracker, Graph and Goal, same aspect ratio so nothing shifts", () => {
    expect(SHOWCASE_VIEWS.map((view) => view.id)).toEqual([
      "dashboard",
      "tracker",
      "graph",
      "goal",
    ]);
    const [first, ...rest] = SHOWCASE_VIEWS;
    for (const view of rest) expect(view.width / view.height).toBe(first.width / first.height);
  });

  it("matches what scripts/capture-showcase.mjs writes (viewport x scale)", () => {
    const script = readFileSync("scripts/capture-showcase.mjs", "utf8");
    const viewport = script.match(/VIEWPORT = \{ width: (\d+), height: (\d+) \}/);
    const scale = script.match(/SCALE = ([\d.]+)/);
    expect(viewport && scale).toBeTruthy();
    for (const view of SHOWCASE_VIEWS) {
      expect(view.width).toBe(Math.round(Number(viewport?.[1]) * Number(scale?.[1])));
      expect(view.height).toBe(Math.round(Number(viewport?.[2]) * Number(scale?.[1])));
    }
  });

  it("is 3:2, the ratio the frame's height-capped width (tokens.css) is built on", () => {
    const tokens = readFileSync("src/styles/tokens.css", "utf8");
    const ratio = tokens.match(/--container-showcase: calc\(\(100dvh - [\d.]+rem\) \* ([\d.]+)\)/);
    expect(ratio).toBeTruthy();
    for (const view of SHOWCASE_VIEWS) expect(view.width / view.height).toBe(Number(ratio?.[1]));
  });

  it("wraps around when turning", () => {
    expect(nextIndex(0, 2)).toBe(1);
    expect(nextIndex(1, 2)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
  });

  it("maps keys to dots", () => {
    expect(keyIndex("ArrowRight", 1, 2)).toBe(0);
    expect(keyIndex("ArrowLeft", 0, 2)).toBe(1);
    expect(keyIndex("Home", 1, 2)).toBe(0);
    expect(keyIndex("End", 0, 2)).toBe(1);
    expect(keyIndex("a", 0, 2)).toBeNull();
  });

  it("has a quote with an attribution", () => {
    expect(SHOWCASE_QUOTE.text.length).toBeGreaterThan(20);
    expect(SHOWCASE_QUOTE.author.length).toBeGreaterThan(0);
  });
});
