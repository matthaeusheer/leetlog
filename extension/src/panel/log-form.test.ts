import { describe, expect, it } from "vitest";
import type { ContextProblem, ContextTopic } from "../protocol";
import {
  attemptRequest,
  customFacts,
  draftKey,
  factsOfProblem,
  newDraft,
  readFacts,
  readPrefill,
  targetOf,
  trackerHref,
} from "./log-form";

const topics: ContextTopic[] = [
  { id: "t-arrays", name: "Arrays & Hashing", hue: 25 },
  { id: "t-dp", name: "1-D DP", hue: 280 },
];
const twoSum: ContextProblem = {
  id: "p-two-sum",
  name: "Two Sum",
  leetcode_number: 1,
  difficulty: "Easy",
  topic_id: "t-arrays",
};
const mine: ContextProblem = {
  id: "p-decorators",
  name: "Python decorators",
  leetcode_number: null,
  difficulty: null,
  topic_id: null,
};
const ids = { problemId: "new-problem-id", attemptId: "new-attempt-id" };
const today = "2026-12-05";

const climbingStairs = {
  site: "leetcode" as const,
  slug: "climbing-stairs",
  name: "Climbing Stairs",
  number: 70,
  difficulty: "Easy" as const,
  topic: "1-D DP",
  url: "https://leetcode.com/problems/climbing-stairs/",
};

describe("which Problem the form logs to", () => {
  it("is the user's Problem when the facts match one", () => {
    const facts = { ...climbingStairs, name: "Two Sum", number: 1 };
    expect(targetOf(facts, [twoSum, mine]).problem).toBe(twoSum);
    expect(targetOf(customFacts(" python DECORATORS "), [twoSum, mine]).problem).toBe(mine);
  });

  it("is a new Problem otherwise", () => {
    expect(targetOf(climbingStairs, [twoSum, mine])).toEqual({
      facts: climbingStairs,
      problem: null,
    });
  });

  it("describes the user's Problem with the table's facts when it has a LeetCode number", () => {
    expect(factsOfProblem(twoSum)).toMatchObject({
      name: "Two Sum",
      number: 1,
      url: "https://leetcode.com/problems/two-sum/",
    });
    expect(factsOfProblem(mine)).toMatchObject({ name: "Python decorators", number: null });
  });

  it("gives a custom name a slug and a URL", () => {
    expect(customFacts("  Python decorators ")).toEqual({
      site: "leetcode",
      slug: "python-decorators",
      name: "Python decorators",
      number: null,
      difficulty: null,
      topic: null,
      url: "https://leetcode.com/problems/python-decorators/",
    });
  });

  it("keeps one draft per Problem, whichever way it was picked", () => {
    expect(draftKey(factsOfProblem(twoSum))).toBe(draftKey({ ...climbingStairs, number: 1 }));
    expect(draftKey(customFacts("Python Decorators"))).toBe(draftKey(factsOfProblem(mine)));
    expect(draftKey(climbingStairs)).not.toBe(draftKey(factsOfProblem(twoSum)));
  });
});

describe("a new draft", () => {
  it("starts today, empty, with the facts' Topic and Difficulty for a new Problem", () => {
    expect(newDraft(targetOf(climbingStairs, [twoSum]), topics, today, ids)).toEqual({
      form: { date: today, minutes: "", solved: null, redo: null, reflection: "" },
      topicId: "t-dp",
      difficulty: "Easy",
      ...ids,
    });
  });

  it("starts with the page's prefill: date, minutes and Solved?", () => {
    const prefill = { date: "2026-12-04", minutes: "18", solved: "With solutions" as const };
    expect(newDraft(targetOf(climbingStairs, [twoSum]), topics, today, ids, prefill).form).toEqual({
      date: "2026-12-04",
      minutes: "18",
      solved: "With solutions",
      redo: null,
      reflection: "",
    });
  });

  it("leaves the Topic empty when the user has no Topic of that name", () => {
    const facts = { ...climbingStairs, topic: "Recursion" };
    expect(newDraft(targetOf(facts, []), topics, today, ids).topicId).toBeNull();
  });
});

describe("facts handed to the panel", () => {
  it("are read field by field", () => {
    expect(readFacts(JSON.parse(JSON.stringify(climbingStairs)))).toEqual(climbingStairs);
    const bare = { ...climbingStairs, number: null, difficulty: null, topic: null };
    expect(readFacts(bare)).toEqual(bare);
  });

  it("are nothing when malformed", () => {
    expect(readFacts(null)).toBeNull();
    expect(readFacts({ ...climbingStairs, name: "  " })).toBeNull();
    expect(readFacts({ ...climbingStairs, site: "codeforces" })).toBeNull();
    expect(readFacts({ ...climbingStairs, difficulty: "Brutal" })).toBeNull();
    expect(readFacts({ ...climbingStairs, number: "70" })).toBeNull();
  });
});

describe("a prefill handed to the panel", () => {
  it("is read field by field", () => {
    const prefill = { date: today, minutes: "3", solved: "Yes" };
    expect(readPrefill(JSON.parse(JSON.stringify(prefill)))).toEqual(prefill);
    expect(readPrefill({ date: today, minutes: "", solved: null })).toEqual({
      date: today,
      minutes: "",
      solved: null,
    });
  });

  it("is nothing when malformed", () => {
    expect(readPrefill(null)).toBeNull();
    expect(readPrefill("Yes")).toBeNull();
    expect(readPrefill({ date: "05.12.2026", minutes: "3", solved: "Yes" })).toBeNull();
    expect(readPrefill({ date: today, minutes: "three", solved: "Yes" })).toBeNull();
    expect(readPrefill({ date: today, minutes: "3", solved: "Mostly" })).toBeNull();
  });
});

describe("the request Save sends", () => {
  it("logs the typed Attempt to the user's Problem", () => {
    const target = targetOf(factsOfProblem(twoSum), [twoSum]);
    const draft = {
      ...newDraft(target, topics, today, ids),
      form: {
        date: "2026-12-04",
        minutes: "025",
        solved: "With hints" as const,
        redo: "2026-12-12",
        reflection: "Hash map of complements.",
      },
    };
    expect(attemptRequest(target, draft)).toEqual({
      problem: {
        id: "new-problem-id",
        facts: factsOfProblem(twoSum),
        topic_id: null,
        difficulty: null,
      },
      attempt: {
        id: "new-attempt-id",
        attempted_on: "2026-12-04",
        time_taken_min: 25,
        solved: "With hints",
        redo_on: "2026-12-12",
        reflection: "Hash map of complements.",
      },
    });
  });

  it("sends the picked Topic and Difficulty for a new Problem, and no time or reflection as null", () => {
    const target = targetOf(climbingStairs, [twoSum]);
    const draft = {
      ...newDraft(target, topics, today, ids),
      topicId: "t-arrays",
      difficulty: "Medium" as const,
      form: { date: today, minutes: "", solved: null, redo: null, reflection: "  \n" },
    };
    expect(attemptRequest(target, draft)).toEqual({
      problem: {
        id: "new-problem-id",
        facts: climbingStairs,
        topic_id: "t-arrays",
        difficulty: "Medium",
      },
      attempt: {
        id: "new-attempt-id",
        attempted_on: today,
        time_taken_min: null,
        solved: null,
        redo_on: null,
        reflection: null,
      },
    });
  });
});

describe("trackerHref (Open in Tracker)", () => {
  it("opens the Tracker with the saved Attempt highlighted", () => {
    expect(trackerHref("https://leetlog.dev", { problemId: "p-two-sum", attemptId: "a-1" })).toBe(
      "https://leetlog.dev/tracker?highlight=p-two-sum&attempt=a-1",
    );
  });

  it("encodes the ids", () => {
    expect(trackerHref("http://localhost:3000", { problemId: "a b&c", attemptId: "d" })).toBe(
      "http://localhost:3000/tracker?highlight=a+b%26c&attempt=d",
    );
  });
});
