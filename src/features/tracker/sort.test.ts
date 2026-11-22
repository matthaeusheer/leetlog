import { describe, expect, it } from "vitest";
import { DEFAULT_SORT, formatSort, isDefaultSort, nextSort, parseSort } from "./sort";

describe("sort order in the URL", () => {
  it("reads ascending and descending, and falls back to newest first", () => {
    expect(parseSort("topic")).toEqual({ key: "topic", desc: false });
    expect(parseSort("-topic")).toEqual({ key: "topic", desc: true });
    expect(parseSort(null)).toEqual({ key: "date", desc: true });
    expect(parseSort("nonsense")).toEqual({ key: "date", desc: true });
    expect(parseSort("-reflection")).toEqual({ key: "date", desc: true });
  });

  it("leaves the URL clean for the default only", () => {
    expect(formatSort({ key: "date", desc: true })).toBeNull();
    expect(formatSort({ key: "date", desc: false })).toBe("date");
    expect(formatSort({ key: "solved", desc: true })).toBe("-solved");
  });
});

describe("clicking a column header", () => {
  it("goes one way, the other way, then back to newest first", () => {
    const first = nextSort(DEFAULT_SORT, "difficulty");
    expect(first).toEqual({ key: "difficulty", desc: false });
    const second = nextSort(first, "difficulty");
    expect(second).toEqual({ key: "difficulty", desc: true });
    expect(isDefaultSort(nextSort(second, "difficulty"))).toBe(true);
  });

  it("starts over when another column is clicked", () => {
    expect(nextSort({ key: "topic", desc: true }, "solved")).toEqual({
      key: "solved",
      desc: false,
    });
  });

  it("toggles the date between newest and oldest first", () => {
    const oldest = nextSort(DEFAULT_SORT, "date");
    expect(oldest).toEqual({ key: "date", desc: false });
    expect(isDefaultSort(nextSort(oldest, "date"))).toBe(true);
    expect(nextSort({ key: "topic", desc: false }, "date")).toEqual({ key: "date", desc: true });
  });
});
