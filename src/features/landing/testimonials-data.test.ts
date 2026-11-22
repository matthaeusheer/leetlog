import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  dealColumns,
  type Testimonial,
  testimonials,
  visibleTestimonials,
} from "./testimonials-data";

const real: Testimonial = { name: "A B", handle: "ab", quote: "q", verified: true };
const fake: Testimonial = { name: "C D", handle: "cd", quote: "q", verified: false };

describe("visibleTestimonials", () => {
  it.each([
    "production",
    "test",
    undefined,
    "",
  ])("hides unverified entries when NODE_ENV is %j", (env) => {
    expect(visibleTestimonials([real, fake], env)).toEqual([real]);
  });

  it("shows unverified entries in development", () => {
    expect(visibleTestimonials([real, fake], "development")).toEqual([real, fake]);
  });

  it("is empty in production when nothing is verified", () => {
    expect(visibleTestimonials([fake], "production")).toEqual([]);
  });
});

describe("dealColumns", () => {
  it("deals round-robin", () => {
    expect(dealColumns([1, 2, 3, 4, 5], 3)).toEqual([[1, 4], [2, 5], [3]]);
  });

  it.each([1, 2])("never leaves a column empty with %i item(s)", (n) => {
    const items = Array.from({ length: n }, (_, i) => i);
    expect(dealColumns(items, 3)).toEqual(items.map((i) => [i]));
  });

  it("is empty for no items", () => {
    expect(dealColumns([], 3)).toEqual([]);
  });
});

describe("committed testimonials", () => {
  it("never shows an unverified entry in production", () => {
    expect(visibleTestimonials(testimonials, "production").every((t) => t.verified)).toBe(true);
  });

  it("has complete entries with unique handles", () => {
    for (const t of testimonials) {
      expect(t.name.trim()).not.toBe("");
      expect(t.handle.trim()).not.toBe("");
      expect(t.quote.trim()).not.toBe("");
    }
    expect(new Set(testimonials.map((t) => t.handle)).size).toBe(testimonials.length);
  });

  it("keeps the PLACEHOLDERS marker exactly while an entry is unverified", () => {
    // The launch preflight greps for this marker, so it must agree with the flags.
    const source = readFileSync(
      fileURLToPath(new URL("./testimonials-data.ts", import.meta.url)),
      "utf8",
    );
    expect(source.includes("PLACEHOLDERS")).toBe(testimonials.some((t) => !t.verified));
  });
});
