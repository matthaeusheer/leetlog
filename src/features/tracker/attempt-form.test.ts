import { describe, expect, it } from "vitest";
import { attemptChanges, cleanMinutes, formChanged, formFromAttempt } from "./attempt-form";
import { blankAttempt } from "./tracker-state";

const blank = blankAttempt({ id: "a", problemId: "p", date: "2026-11-24", now: "" });
const saved = {
  ...blank,
  time_taken_min: 25,
  solved: "With hints" as const,
  redo_on: "2026-12-01",
  reflection: "Two pointers.",
};

describe("the attempt form", () => {
  it("starts from the attempt's values", () => {
    expect(formFromAttempt(saved)).toEqual({
      date: "2026-11-24",
      minutes: "25",
      solved: "With hints",
      redo: "2026-12-01",
      reflection: "Two pointers.",
    });
    expect(formFromAttempt(blank)).toEqual({
      date: "2026-11-24",
      minutes: "",
      solved: null,
      redo: null,
      reflection: "",
    });
  });

  it("keeps minutes to whole numbers", () => {
    expect(cleanMinutes("12a")).toBe("12");
    expect(cleanMinutes("4.5")).toBe("45");
    expect(cleanMinutes("007")).toBe("7");
    expect(cleanMinutes("0")).toBe("0");
    expect(cleanMinutes("123456")).toBe("1234");
    expect(cleanMinutes("")).toBe("");
  });

  it("sends only what changed", () => {
    const form = { ...formFromAttempt(saved), minutes: "30", reflection: "Two pointers. Again." };
    expect(attemptChanges(form, saved)).toEqual({
      time_taken_min: 30,
      reflection: "Two pointers. Again.",
    });
    expect(attemptChanges(formFromAttempt(saved), saved)).toEqual({});
    expect(formChanged(formFromAttempt(saved), saved)).toBe(false);
  });

  it("sends a new attempt's values against a blank one", () => {
    const form = {
      ...formFromAttempt(blank),
      date: "2026-11-23",
      minutes: "18",
      solved: "Yes" as const,
    };
    expect(attemptChanges(form, blank)).toEqual({
      attempted_on: "2026-11-23",
      time_taken_min: 18,
      solved: "Yes",
    });
  });

  it("clears with null, as the grid does", () => {
    const form = {
      ...formFromAttempt(saved),
      minutes: "",
      solved: null,
      redo: null,
      reflection: "  \n",
    };
    expect(attemptChanges(form, saved)).toEqual({
      time_taken_min: null,
      solved: null,
      redo_on: null,
      reflection: null,
    });
    expect(formChanged({ ...formFromAttempt(blank), reflection: " " }, blank)).toBe(false);
  });
});
