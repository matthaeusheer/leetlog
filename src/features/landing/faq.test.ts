import { describe, expect, it } from "vitest";
import { FAQ } from "./faq";

describe("FAQ", () => {
  it("has about a dozen items with unique questions and real answers", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(8);
    expect(FAQ.length).toBeLessThanOrEqual(13);
    expect(new Set(FAQ.map((item) => item.question)).size).toBe(FAQ.length);
    for (const item of FAQ) {
      expect(item.question.endsWith("?")).toBe(true);
      expect(item.answer.length).toBeGreaterThan(40);
    }
  });

  it("answers whether LeetCode still matters, right after why, with a plain yes", () => {
    const questions = FAQ.map((item) => item.question);
    const index = questions.indexOf("Is LeetCode still relevant in 2026?");
    expect(index).toBe(questions.indexOf("But... Why?") + 1);
    expect(FAQ[index]?.answer).toMatch(/^Yes\. /);
    expect(FAQ[index]?.answer).toMatch(/AI-assisted/);
  });

  it("answers how to install with one sentence that points to Settings → Install App", () => {
    const item = FAQ.find((faq) => faq.question === "Can I install LeetLog as an app?");
    expect(item).toBeDefined();
    expect(item?.answer.match(/[.!?](\s|$)/g)).toHaveLength(1);
    expect(item?.answer).toContain("Settings → Install App");
  });

  it("asks about installing right after trying without an account", () => {
    const questions = FAQ.map((item) => item.question);
    expect(questions.indexOf("Can I install LeetLog as an app?")).toBe(
      questions.indexOf("Can I try LeetLog without an account?") + 1,
    );
  });

  it("points to Settings → Browser Extension, after installing the app", () => {
    const questions = FAQ.map((item) => item.question);
    const index = questions.indexOf("Is there a browser extension?");
    expect(index).toBeGreaterThan(questions.indexOf("Can I install LeetLog as an app?"));
    expect(FAQ[index]?.answer).toContain("Settings → Browser Extension");
  });
});
