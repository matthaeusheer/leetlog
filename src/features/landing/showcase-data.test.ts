import { describe, expect, it } from "vitest";
import { keyIndex, nextIndex, SHOWCASE_QUOTE, SHOWCASE_VIEWS } from "./showcase-data";

describe("showcase", () => {
  it("shows the Dashboard and the Graph, same aspect ratio so nothing shifts", () => {
    expect(SHOWCASE_VIEWS.map((view) => view.id)).toEqual(["dashboard", "graph"]);
    const [first, ...rest] = SHOWCASE_VIEWS;
    for (const view of rest) expect(view.width / view.height).toBe(first.width / first.height);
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
