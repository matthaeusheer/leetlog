import { describe, expect, it } from "vitest";
import {
  ALL_OPEN,
  anyOpen,
  isOpen,
  parseSectionCollapse,
  sectionCollapseCookie,
  serializeSectionCollapse,
  toggleAll,
  toggleSection,
} from "./section-collapse";

const KEYS = ["arrays", "trees", "none"];

describe("section collapse", () => {
  it("starts with every section open, and Collapse all closes them all", () => {
    expect(KEYS.every((key) => isOpen(ALL_OPEN, key))).toBe(true);
    const closed = toggleAll(ALL_OPEN, KEYS);
    expect(KEYS.some((key) => isOpen(closed, key))).toBe(false);
    expect(anyOpen(closed, KEYS)).toBe(false);
    expect(anyOpen(toggleAll(closed, KEYS), KEYS)).toBe(true);
  });

  it("follows single toggles: closing the last open section reads as all collapsed", () => {
    let state = toggleSection(ALL_OPEN, "trees", KEYS);
    expect(isOpen(state, "trees")).toBe(false);
    expect(isOpen(state, "arrays")).toBe(true);
    state = toggleSection(state, "arrays", KEYS);
    state = toggleSection(state, "none", KEYS);
    expect(anyOpen(state, KEYS)).toBe(false);
    // All closed by hand is the same as Collapse all: a Topic added later arrives collapsed.
    expect(isOpen(state, "graphs")).toBe(false);
    state = toggleSection(state, "trees", KEYS);
    expect(KEYS.filter((key) => isOpen(state, key))).toEqual(["trees"]);
  });

  it("after Collapse all, opening one keeps the rest closed and Collapse all closes it again", () => {
    const one = toggleSection(toggleAll(ALL_OPEN, KEYS), "arrays", KEYS);
    expect(KEYS.filter((key) => isOpen(one, key))).toEqual(["arrays"]);
    expect(anyOpen(toggleAll(one, KEYS), KEYS)).toBe(false);
  });

  it("forgets toggles of sections that are gone", () => {
    const state = toggleSection(toggleSection(ALL_OPEN, "old", ["old", ...KEYS]), "trees", KEYS);
    expect(state.except).toEqual(["trees"]);
  });

  it("is remembered as a short cookie value, per page, and reads back the same", () => {
    const state = toggleSection(toggleAll(ALL_OPEN, KEYS), "1f0c-ab", KEYS);
    const value = serializeSectionCollapse(state);
    expect(value).toBe("c.1f0c-ab");
    expect(parseSectionCollapse(value)).toEqual(state);
    expect(serializeSectionCollapse(ALL_OPEN)).toBe("e");
    expect(sectionCollapseCookie("library", state)).toBe(
      "sections-library=c.1f0c-ab; path=/library; max-age=31536000; samesite=lax",
    );
  });

  it("reads a missing or broken value as every section open", () => {
    for (const raw of [undefined, "", "x", "c.<script>", "e.a b", "c..a"])
      expect(parseSectionCollapse(raw)).toEqual(ALL_OPEN);
    expect(parseSectionCollapse("c")).toEqual({ collapsed: true, except: [] });
  });
});
