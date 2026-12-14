import { describe, expect, it } from "vitest";
import { CLEAR_VALUE, chipFilter, typeAheadKey } from "./type-ahead";

/** The options in the order the dropdown lists them once filtered, as cmdk ranks them. */
const ranked = (labels: string[], search: string) =>
  labels
    .map((label) => ({ label, score: chipFilter(label, search) }))
    .filter((option) => option.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((option) => option.label);

const SOLVED = ["Yes", "With hints", "With solutions", "No"];

describe("chipFilter", () => {
  it("puts Yes first for y, so y + Enter picks it", () => {
    expect(ranked(SOLVED, "y")[0]).toBe("Yes");
  });

  it("finds a later word's start, after the labels that start with it", () => {
    expect(ranked(["Hashing", "Arrays & Hashing", "Graphs"], "h")).toEqual([
      "Hashing",
      "Arrays & Hashing",
      "Graphs",
    ]);
    expect(ranked(SOLVED, "sol")).toEqual(["With solutions"]);
  });

  it("ignores case and the spaces round the search", () => {
    expect(ranked(["Medium", "Easy"], " MED ")).toEqual(["Medium"]);
  });

  it("hides what does not contain the search", () => {
    expect(ranked(SOLVED, "q")).toEqual([]);
  });

  it("matches Clear only by its keywords, after any label", () => {
    const clear = (search: string) => chipFilter(CLEAR_VALUE, search, ["clear", "none"]);
    expect(clear("n")).toBeGreaterThan(0);
    expect(clear("cl")).toBeGreaterThan(0);
    expect(chipFilter("No", "n")).toBeGreaterThan(clear("n"));
    expect(chipFilter("Combinatorics", "c")).toBeGreaterThan(clear("c"));
    expect(clear("_")).toBe(0);
    expect(clear("x")).toBe(0);
  });

  it("keeps every option while nothing is typed", () => {
    expect(ranked(SOLVED, "")).toEqual(SOLVED);
  });
});

const key = (key: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey", boolean>> = {}) =>
  typeAheadKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe("typeAheadKey", () => {
  it("starts a search with a letter or digit, as typed", () => {
    expect(key("y")).toBe("y");
    expect(key("Y")).toBe("Y");
    expect(key("ä")).toBe("ä");
    expect(key("1")).toBe("1");
  });

  it("leaves keys that already mean something: Space, Enter, arrows, / and shortcuts", () => {
    for (const other of [" ", "Enter", "ArrowDown", "Tab", "Escape", "/", "["]) {
      expect(key(other)).toBeNull();
    }
    expect(key("k", { metaKey: true })).toBeNull();
    expect(key("y", { ctrlKey: true })).toBeNull();
    expect(key("y", { altKey: true, metaKey: true })).toBeNull();
  });

  it("takes a letter typed with AltGr or Option", () => {
    expect(key("ą", { ctrlKey: true, altKey: true })).toBe("ą");
    expect(key("ø", { altKey: true })).toBe("ø");
  });
});
