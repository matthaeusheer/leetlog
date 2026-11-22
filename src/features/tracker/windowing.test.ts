import { describe, expect, it } from "vitest";
import { attemptTop, blockTops, OVERSCAN, ROW_HEIGHT, visibleRange, withPinned } from "./windowing";

describe("blockTops", () => {
  it("stacks blocks by their row count", () => {
    expect(blockTops([1, 3, 2])).toEqual([0, 32, 128, 192]);
    expect(blockTops([])).toEqual([0]);
  });
});

describe("visibleRange", () => {
  const rows = Array.from({ length: 1000 }, () => 1);
  const tops = blockTops(rows);

  it("renders the first screenful at the top", () => {
    const { start, end } = visibleRange(tops, 0, 800);
    expect(start).toBe(0);
    expect(end).toBeGreaterThanOrEqual(Math.ceil(800 / ROW_HEIGHT));
    expect(end).toBeLessThan(80);
  });

  it("follows the scroll offset and keeps an overscan on both sides", () => {
    const scrollTop = 500 * ROW_HEIGHT;
    const { start, end } = visibleRange(tops, scrollTop, 800);
    expect(start * ROW_HEIGHT).toBeLessThanOrEqual(scrollTop - OVERSCAN + 64);
    expect(end * ROW_HEIGHT).toBeGreaterThanOrEqual(scrollTop + 800 + OVERSCAN - 64);
    expect(end - start).toBeLessThan(120);
  });

  it("clamps at the end and handles empty lists", () => {
    const { start, end } = visibleRange(tops, 10 ** 9, 800);
    expect(end).toBe(1000);
    expect(start).toBeLessThan(end);
    expect(visibleRange([0], 0, 800)).toEqual({ start: 0, end: 0 });
  });

  it("works with multi-row blocks", () => {
    const { start, end } = visibleRange(blockTops([5, 5, 5, 5, 5, 5, 5, 5, 5, 5]), 0, 100);
    expect(start).toBe(0);
    expect(end).toBeLessThanOrEqual(10);
    expect(end).toBeGreaterThan(1);
  });
});

describe("attemptTop", () => {
  const groups = [
    { problem: { id: "p1" }, attempts: [{ id: "a" }, { id: "b" }, { id: "c" }] },
    { problem: { id: "p2" }, attempts: [{ id: "d" }, { id: "e" }] },
  ];

  it("is the row's offset below the header, within its Problem's block", () => {
    expect(attemptTop(groups, "a")).toBe(32);
    expect(attemptTop(groups, "e")).toBe(32 + 4 * 32);
    expect(attemptTop(groups, "gone")).toBeNull();
  });
});

describe("withPinned", () => {
  // Ten blocks of two rows each.
  const tops = blockTops(Array.from({ length: 10 }, () => 2));

  it("renders the window alone when nothing is pinned or the pinned block is in it", () => {
    const plain = { before: null, after: null, gapBefore: 0, gapAfter: 0, top: 128, bottom: 256 };
    expect(withPinned(tops, { start: 2, end: 6 }, null)).toEqual(plain);
    expect(withPinned(tops, { start: 2, end: 6 }, 2)).toEqual(plain);
    expect(withPinned(tops, { start: 2, end: 6 }, 5)).toEqual(plain);
  });

  it("keeps a pinned block that is scrolled past, at its own place", () => {
    expect(withPinned(tops, { start: 4, end: 6 }, 1)).toEqual({
      top: 64,
      before: 1,
      gapBefore: 128,
      gapAfter: 0,
      after: null,
      bottom: 256,
    });
  });

  it("keeps a pinned block that is further down", () => {
    expect(withPinned(tops, { start: 0, end: 3 }, 8)).toEqual({
      top: 0,
      before: null,
      gapBefore: 0,
      gapAfter: 320,
      after: 8,
      bottom: 64,
    });
  });

  it("never changes the height of the table", () => {
    const height = (part: ReturnType<typeof withPinned>, start: number, end: number) =>
      part.top +
      part.gapBefore +
      part.gapAfter +
      part.bottom +
      (tops[end] - tops[start]) +
      (part.before === null ? 0 : 64) +
      (part.after === null ? 0 : 64);
    for (const pin of [null, 0, 3, 4, 5, 6, 9])
      expect(height(withPinned(tops, { start: 4, end: 6 }, pin), 4, 6)).toBe(640);
  });
});
