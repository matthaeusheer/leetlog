import { describe, expect, it } from "vitest";
import { blockTops, OVERSCAN, ROW_HEIGHT, visibleRange } from "./windowing";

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
