import { describe, expect, it } from "vitest";
import { FAQ } from "./faq";

describe("FAQ", () => {
  it("has about ten items with unique questions and real answers", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(8);
    expect(FAQ.length).toBeLessThanOrEqual(12);
    expect(new Set(FAQ.map((item) => item.question)).size).toBe(FAQ.length);
    for (const item of FAQ) {
      expect(item.question.endsWith("?")).toBe(true);
      expect(item.answer.length).toBeGreaterThan(40);
    }
  });
});
