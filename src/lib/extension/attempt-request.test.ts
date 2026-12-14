import { describe, expect, it } from "vitest";
import { parseAttemptRequest } from "./attempt-request";

const PROBLEM_ID = "0b6f1c1e-2c4f-4c55-9d43-6f1f1a3c9e01";
const ATTEMPT_ID = "6a1e9d3b-8f5c-4e2a-b1d7-2c9e4f0a7b12";
const TOPIC_ID = "f3c2b1a0-9d8e-4f7a-8b6c-5d4e3f2a1b0c";

function body() {
  return {
    problem: {
      id: PROBLEM_ID,
      facts: {
        site: "leetcode",
        slug: "two-sum",
        name: "Two Sum",
        number: 1,
        difficulty: "Easy",
        topic: "Arrays & Hashing",
        url: "https://leetcode.com/problems/two-sum/",
      },
      topic_id: TOPIC_ID,
      difficulty: "Easy",
    },
    attempt: {
      id: ATTEMPT_ID,
      attempted_on: "2026-12-05",
      time_taken_min: 17,
      solved: "Yes",
      redo_on: null,
      reflection: "Hash map of complements.",
    },
  };
}

/** The body with one field replaced, by a dotted path. */
function withField(path: string, value: unknown) {
  const next = body() as Record<string, unknown>;
  const keys = path.split(".");
  let node = next;
  for (const key of keys.slice(0, -1)) node = node[key] as Record<string, unknown>;
  node[keys.at(-1) as string] = value;
  return next;
}

describe("parseAttemptRequest", () => {
  it("accepts a full request", () => {
    expect(parseAttemptRequest(body())).toEqual({ ok: true, value: body() });
  });

  it("accepts the optional values as null", () => {
    const result = parseAttemptRequest({
      problem: {
        id: PROBLEM_ID,
        facts: { ...body().problem.facts, number: null, difficulty: null, topic: null },
        topic_id: null,
        difficulty: null,
      },
      attempt: {
        id: ATTEMPT_ID,
        attempted_on: "2026-02-28",
        time_taken_min: null,
        solved: null,
        redo_on: null,
        reflection: null,
      },
    });
    expect(result.ok).toBe(true);
  });

  it("keeps only the known fields", () => {
    const extra = { ...body(), admin: true };
    (extra.attempt as Record<string, unknown>).user_id = "someone else";
    expect(parseAttemptRequest(extra)).toEqual({ ok: true, value: body() });
  });

  it("stores a blank reflection as none and trims the name", () => {
    const result = parseAttemptRequest(withField("attempt.reflection", "   \n")) as {
      ok: true;
      value: ReturnType<typeof body>;
    };
    expect(result.value.attempt.reflection).toBeNull();
    const named = parseAttemptRequest(withField("problem.facts.name", "  Two Sum ")) as {
      ok: true;
      value: ReturnType<typeof body>;
    };
    expect(named.value.problem.facts.name).toBe("Two Sum");
  });

  it.each([
    ["minutes", "attempt.time_taken_min", 0],
    ["minutes", "attempt.time_taken_min", 9999],
    ["a redo date", "attempt.redo_on", "2027-01-31"],
    ["a leap day", "attempt.attempted_on", "2028-02-29"],
    ["a NeetCode page", "problem.facts.site", "neetcode"],
    ["an http URL", "problem.facts.url", "http://localhost:3000/x"],
    ["the longest reflection", "attempt.reflection", "x".repeat(20000)],
    ["the longest name", "problem.facts.name", "n".repeat(200)],
    ["each status", "attempt.solved", "With solutions"],
  ])("accepts %s at %s = %j", (_, path, value) => {
    expect(parseAttemptRequest(withField(path, value)).ok).toBe(true);
  });

  it.each([
    ["no body", "", undefined],
    ["a problem id that is no uuid", "problem.id", "p1"],
    ["an attempt id that is no uuid", "attempt.id", 42],
    ["a topic id that is no uuid", "problem.topic_id", "arrays"],
    ["an unknown site", "problem.facts.site", "hackerrank"],
    ["an empty slug", "problem.facts.slug", ""],
    ["an empty name", "problem.facts.name", "   "],
    ["a name over the limit", "problem.facts.name", "n".repeat(201)],
    ["a number that is no whole number", "problem.facts.number", 1.5],
    ["a number below 1", "problem.facts.number", 0],
    ["a number as text", "problem.facts.number", "1"],
    ["an unknown facts difficulty", "problem.facts.difficulty", "Insane"],
    ["an unknown difficulty", "problem.difficulty", "easy"],
    ["a topic that is no text", "problem.facts.topic", 3],
    ["a URL that is not http(s)", "problem.facts.url", "javascript:alert(1)"],
    ["a URL that is no URL", "problem.facts.url", "leetcode.com/problems/two-sum"],
    ["a URL over the limit", "problem.facts.url", `https://x.dev/${"a".repeat(2048)}`],
    ["a date that is not ISO", "attempt.attempted_on", "05.12.2026"],
    ["a date that does not exist", "attempt.attempted_on", "2026-02-30"],
    ["a month that does not exist", "attempt.attempted_on", "2026-13-45"],
    ["a redo day that does not exist", "attempt.redo_on", "2026-00-10"],
    ["a missing date", "attempt.attempted_on", null],
    ["a redo date with a time", "attempt.redo_on", "2026-12-05T10:00:00Z"],
    ["negative minutes", "attempt.time_taken_min", -1],
    ["too many minutes", "attempt.time_taken_min", 10000],
    ["fractional minutes", "attempt.time_taken_min", 2.5],
    ["minutes as text", "attempt.time_taken_min", "17"],
    ["an unknown status", "attempt.solved", "Maybe"],
    ["a reflection over the limit", "attempt.reflection", "x".repeat(20001)],
    ["a reflection that is no text", "attempt.reflection", ["x"]],
    ["no facts", "problem.facts", null],
    ["no attempt", "attempt", "x"],
  ])("refuses %s", (_, path, value) => {
    const input = path === "" ? value : withField(path, value);
    const result = parseAttemptRequest(input);
    expect(result.ok).toBe(false);
  });

  it("names the field that is wrong", () => {
    expect(parseAttemptRequest(withField("attempt.time_taken_min", -1))).toEqual({
      ok: false,
      error: "attempt.time_taken_min must be whole minutes from 0 to 9999",
    });
  });
});
