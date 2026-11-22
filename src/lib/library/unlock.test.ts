import { describe, expect, it } from "vitest";
import { CLEAN_CASES, THIN_RECALLS } from "./clean-cases";
import {
  ADOPT_LIMIT,
  adoptionsLeft,
  cleanText,
  itemState,
  RECALL_MIN_CHARS,
  recallProblem,
  unlockVia,
  WHY_MAX_CHARS,
  whyProblem,
} from "./unlock";

describe("unlockVia", () => {
  const related = [167, 125];
  it("opens by an Attempt on a related problem", () => {
    expect(unlockVia({ related, attempted: new Set([125]), recalled: false })).toBe("attempt");
  });
  it("prefers the Attempt over a recall", () => {
    expect(unlockVia({ related, attempted: new Set([167]), recalled: true })).toBe("attempt");
  });
  it("opens by a recall answer", () => {
    expect(unlockVia({ related, attempted: new Set([1]), recalled: true })).toBe("recall");
  });
  it("stays closed with neither", () => {
    expect(unlockVia({ related, attempted: new Set([1]), recalled: false })).toBeNull();
  });
});

describe("recallProblem", () => {
  it("wants a short sentence from memory", () => {
    expect(recallProblem("")).not.toBeNull();
    expect(recallProblem("a".repeat(RECALL_MIN_CHARS + 5))).not.toBeNull(); // one word
    expect(recallProblem("sorted pair")).not.toBeNull(); // too short
    expect(recallProblem("when the input is sorted and I need a pair")).toBeNull();
    expect(recallProblem(`  ${"word ".repeat(500)}`)).not.toBeNull(); // too long
  });
});

describe("whyProblem", () => {
  it("needs 1 to 280 characters once trimmed", () => {
    expect(whyProblem("   ")).not.toBeNull();
    expect(whyProblem("I keep forgetting it.")).toBeNull();
    expect(whyProblem("w".repeat(WHY_MAX_CHARS))).toBeNull();
    expect(whyProblem("w".repeat(WHY_MAX_CHARS + 1))).not.toBeNull();
  });
});

describe("adoptionsLeft", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it("has all of them with no adoptions", () => {
    expect(adoptionsLeft([], now)).toEqual({ left: ADOPT_LIMIT, freeAt: null });
  });
  it("counts the adoptions of the last 7 days only", () => {
    expect(adoptionsLeft([daysAgo(1), daysAgo(8), daysAgo(30)], now).left).toBe(2);
  });
  it("says when the oldest one leaves the window once none is left", () => {
    const result = adoptionsLeft([daysAgo(1), daysAgo(3), daysAgo(6)], now);
    expect(result.left).toBe(0);
    expect(result.freeAt?.toISOString()).toBe(
      new Date(new Date(daysAgo(6)).getTime() + 7 * 86_400_000).toISOString(),
    );
  });
});

describe("itemState", () => {
  it("shows added, newer, unlocked and locked", () => {
    expect(itemState({ copyVersion: 1, version: 1, unlocked: false })).toBe("added");
    expect(itemState({ copyVersion: 1, version: 2, unlocked: false })).toBe("newer");
    expect(itemState({ copyVersion: null, version: 1, unlocked: true })).toBe("unlocked");
    expect(itemState({ copyVersion: null, version: 1, unlocked: false })).toBe("locked");
  });
});

describe("cleanText and the floors", () => {
  it.each(CLEAN_CASES)("cleans %j to %j", (input, cleaned) => {
    expect(cleanText(input)).toBe(cleaned);
  });
  it("refuses thin recalls however they are padded", () => {
    for (const text of THIN_RECALLS)
      expect(recallProblem(text), JSON.stringify(text)).not.toBeNull();
  });
  it("refuses a Why note of only invisible characters or tabs", () => {
    for (const text of ["\t\t", "\u200B\u200B", "\n"]) expect(whyProblem(text)).not.toBeNull();
  });
});
