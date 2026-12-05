import { describe, expect, it } from "vitest";
import type { StorageArea } from "./panel/drafts";
import { opensOnAccept, prefillOf, problemStates } from "./problem-state";

function fakeArea(): StorageArea & { items: Record<string, unknown> } {
  const items: Record<string, unknown> = {};
  return {
    items,
    async get(key) {
      return key in items ? { [key]: structuredClone(items[key]) } : {};
    },
    async set(values) {
      Object.assign(items, structuredClone(values));
    },
    async remove(key) {
      delete items[key];
    },
  };
}

const today = "2026-12-05";

describe("a problem's state in the browser session", () => {
  it("starts with no time, no solution seen, never saved", async () => {
    const states = problemStates(fakeArea());
    expect(await states.load("number:1")).toEqual({
      seconds: 0,
      sawSolutions: false,
      savedOn: null,
    });
  });

  it("sums Active time from every tab of the problem", async () => {
    const states = problemStates(fakeArea());
    await Promise.all([
      states.addSeconds("number:1", 40),
      states.addSeconds("number:1", 25),
      states.addSeconds("number:70", 5),
    ]);
    expect((await states.load("number:1")).seconds).toBe(65);
    expect((await states.load("number:70")).seconds).toBe(5);
  });

  it("remembers that the solutions were opened", async () => {
    const states = problemStates(fakeArea());
    await states.sawSolutions("number:1");
    expect(await states.load("number:1")).toMatchObject({ sawSolutions: true });
    expect(await states.load("number:70")).toMatchObject({ sawSolutions: false });
  });

  it("starts again after Save, remembering the day", async () => {
    const states = problemStates(fakeArea());
    await states.addSeconds("number:1", 600);
    await states.sawSolutions("number:1");
    await states.saved("number:1", today);
    expect(await states.load("number:1")).toEqual({
      seconds: 0,
      sawSolutions: false,
      savedOn: today,
    });
    await states.addSeconds("number:1", 30);
    expect(await states.load("number:1")).toEqual({
      seconds: 30,
      sawSolutions: false,
      savedOn: today,
    });
  });

  it("reads a broken entry as a fresh one", async () => {
    const area = fakeArea();
    area.items["problem:number:1"] = { seconds: "lots" };
    expect(await problemStates(area).load("number:1")).toEqual({
      seconds: 0,
      sawSolutions: false,
      savedOn: null,
    });
  });
});

describe("an Accepted submission opens the Log panel", () => {
  it("unless an Attempt for the problem was saved today", () => {
    const state = { seconds: 0, sawSolutions: false, savedOn: null };
    expect(opensOnAccept(state, today)).toBe(true);
    expect(opensOnAccept({ ...state, savedOn: "2026-12-04" }, today)).toBe(true);
    expect(opensOnAccept({ ...state, savedOn: today }, today)).toBe(false);
  });
});

describe("the form's prefill", () => {
  const state = { seconds: 0, sawSolutions: false, savedOn: null };

  it("is today, the Active time rounded up to minutes, and Yes after an accept", () => {
    expect(prefillOf({ ...state, seconds: 61 }, { accepted: true, today })).toEqual({
      date: today,
      minutes: "2",
      solved: "Yes",
    });
    expect(prefillOf({ ...state, seconds: 1200 }, { accepted: true, today }).minutes).toBe("20");
  });

  it("leaves the minutes empty without Active time", () => {
    expect(prefillOf(state, { accepted: true, today }).minutes).toBe("");
  });

  it("is With solutions when the solutions were opened first", () => {
    expect(prefillOf({ ...state, sawSolutions: true }, { accepted: true, today }).solved).toBe(
      "With solutions",
    );
    expect(prefillOf({ ...state, sawSolutions: true }, { accepted: false, today }).solved).toBe(
      "With solutions",
    );
  });

  it("guesses nothing about Solved? before an accept", () => {
    expect(prefillOf(state, { accepted: false, today }).solved).toBeNull();
  });
});
