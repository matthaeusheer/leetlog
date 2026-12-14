import { describe, expect, it } from "vitest";
import {
  type AnnotationContext,
  annotationState,
  annotationToShow,
  readAnnotations,
  readLastImports,
  shouldShowAnnotation,
} from "./annotations";

const base: AnnotationContext = {
  problemCount: 12,
  imported: false,
  annotations: {},
  today: "2026-12-07",
  demo: false,
};

describe("shouldShowAnnotation('import')", () => {
  it("shows for a user with Problems who never imported", () => {
    expect(shouldShowAnnotation("import", base)).toBe(true);
    expect(annotationToShow(base)).toBe("import");
  });

  it("leaves a user without Problems to the Get-started banner", () => {
    expect(shouldShowAnnotation("import", { ...base, problemCount: 0 })).toBe(false);
  });

  it("is gone after the first import", () => {
    expect(shouldShowAnnotation("import", { ...base, imported: true })).toBe(false);
  });

  it("is gone for good after Don't show again", () => {
    const annotations = { import: annotationState("never", "2026-12-01") };
    expect(shouldShowAnnotation("import", { ...base, annotations })).toBe(false);
  });

  it("hides for the rest of the day after Maybe later, and comes back the next day", () => {
    const annotations = { import: annotationState("later", "2026-12-07") };
    expect(shouldShowAnnotation("import", { ...base, annotations })).toBe(false);
    expect(shouldShowAnnotation("import", { ...base, annotations, today: "2026-12-08" })).toBe(
      true,
    );
  });

  it("never shows in the Demo", () => {
    expect(shouldShowAnnotation("import", { ...base, demo: true })).toBe(false);
    expect(annotationToShow({ ...base, demo: true })).toBeNull();
  });
});

describe("readAnnotations", () => {
  it("keeps valid choices and drops the rest", () => {
    expect(readAnnotations({ import: { dismissed: true } })).toEqual({
      import: { dismissed: true },
    });
    expect(readAnnotations({ import: { snoozed_on: "2026-12-07" } })).toEqual({
      import: { snoozed_on: "2026-12-07" },
    });
    expect(readAnnotations({ import: { snoozed_on: "soon" }, other: { dismissed: true } })).toEqual(
      {},
    );
    expect(readAnnotations(null)).toEqual({});
  });
});

describe("readLastImports", () => {
  it("reads per-site times", () => {
    expect(readLastImports({ leetcode: "2026-12-06T10:00:00Z", neetcode: 3, x: "2026" })).toEqual({
      leetcode: "2026-12-06T10:00:00Z",
    });
  });
});
