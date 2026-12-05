import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseAttemptRequest } from "./attempt-request";
import {
  MAX_SUBMISSIONS_PER_ATTEMPT,
  parseSubmissionsRequest,
  type SubmissionInput,
} from "./submission-request";

const ATTEMPT_ID = "6a1e9d3b-8f5c-4e2a-b1d7-2c9e4f0a7b12";
const SUBMISSION_ID = "9c2d4e6f-1a3b-4c5d-8e7f-0a1b2c3d4e5f";

function submission(): SubmissionInput {
  return {
    id: SUBMISSION_ID,
    submitted_at: "2026-12-05T10:15:30.000Z",
    site: "leetcode",
    external_id: "1458822731",
    status: "wrong_answer",
    language: "python3",
    code: "class Solution:\n    def twoSum(self, nums, target):\n        return []",
    runtime_ms: null,
    memory_kb: null,
    runtime_percentile: null,
    memory_percentile: null,
    passed_tests: 41,
    total_tests: 63,
    failed_input: "[3,3]\n6",
    actual_output: "[]",
    expected_output: "[0,1]",
    error_message: null,
  };
}

function accepted(): SubmissionInput {
  return {
    ...submission(),
    id: "1f2e3d4c-5b6a-4978-8a7b-6c5d4e3f2a1b",
    external_id: "1458822999",
    status: "accepted",
    runtime_ms: 4,
    memory_kb: 17_800,
    runtime_percentile: 87.25,
    memory_percentile: 12.5,
    passed_tests: 63,
    total_tests: 63,
    failed_input: null,
    actual_output: null,
    expected_output: null,
  };
}

const body = (submissions: unknown[] = [submission()]) => ({ attempt_id: ATTEMPT_ID, submissions });

/** One submission with one field replaced (undefined deletes it). */
function withField(field: string, value: unknown) {
  const next: Record<string, unknown> = { ...submission() };
  if (value === undefined) delete next[field];
  else next[field] = value;
  return body([next]);
}

describe("parseSubmissionsRequest", () => {
  it("accepts Submissions for an Attempt", () => {
    expect(parseSubmissionsRequest(body([submission(), accepted()]))).toEqual({
      ok: true,
      value: body([submission(), accepted()]),
    });
  });

  it("keeps only the known fields", () => {
    const extra = { ...submission(), user_id: "someone else", attempt_id: "x" };
    expect(parseSubmissionsRequest({ ...body([extra]), admin: true })).toEqual({
      ok: true,
      value: body(),
    });
  });

  it("reads a missing optional value as none", () => {
    const bare = {
      id: SUBMISSION_ID,
      submitted_at: "2026-12-05T10:15:30.000Z",
      site: "neetcode",
      status: "compile_error",
    };
    const result = parseSubmissionsRequest(body([bare]));
    expect(result).toEqual({
      ok: true,
      value: body([
        {
          ...bare,
          external_id: null,
          language: null,
          code: null,
          runtime_ms: null,
          memory_kb: null,
          runtime_percentile: null,
          memory_percentile: null,
          passed_tests: null,
          total_tests: null,
          failed_input: null,
          actual_output: null,
          expected_output: null,
          error_message: null,
        },
      ]),
    });
  });

  it("drops code over the limit and keeps the rest of the Submission", () => {
    const result = parseSubmissionsRequest(withField("code", "x".repeat(65_537)));
    expect(result).toMatchObject({ ok: true, value: { submissions: [{ code: null }] } });
    const atLimit = parseSubmissionsRequest(withField("code", "x".repeat(65_536)));
    expect(atLimit).toMatchObject({
      ok: true,
      value: { submissions: [{ code: "x".repeat(65_536) }] },
    });
  });

  it("cuts a failing test or error to 8000 characters", () => {
    const result = parseSubmissionsRequest(withField("error_message", "e".repeat(9000)));
    expect(result).toMatchObject({
      ok: true,
      value: { submissions: [{ error_message: "e".repeat(8000) }] },
    });
  });

  it("never cuts a character in half", () => {
    const result = parseSubmissionsRequest(withField("failed_input", `${"x".repeat(7999)}😀`));
    expect(result).toMatchObject({
      ok: true,
      value: { submissions: [{ failed_input: "x".repeat(7999) }] },
    });
  });

  it("holds the database's cap of 50 per Attempt", () => {
    const sql = readFileSync(
      new URL("../../../supabase/migrations/20261231000000_submissions.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toMatch(
      new RegExp(`max_per_attempt constant int := ${MAX_SUBMISSIONS_PER_ATTEMPT};`),
    );
  });

  it("stores the time in UTC", () => {
    const result = parseSubmissionsRequest(withField("submitted_at", "2026-12-05T11:15:30+01:00"));
    expect(result).toMatchObject({
      ok: true,
      value: { submissions: [{ submitted_at: "2026-12-05T10:15:30.000Z" }] },
    });
  });

  it("accepts 50 Submissions", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      ...submission(),
      id: `9c2d4e6f-1a3b-4c5d-8e7f-0a1b2c3d4e${String(i).padStart(2, "0")}`,
      external_id: String(i),
    }));
    expect(parseSubmissionsRequest(body(many)).ok).toBe(true);
  });

  it.each([
    ["each verdict", "status", "time_limit_exceeded"],
    ["other", "status", "other"],
    ["a percentile of 100", "runtime_percentile", 100],
    ["a percentile of 0", "memory_percentile", 0],
    ["no LeetCode id", "external_id", null],
  ])("accepts %s (%s = %j)", (_, field, value) => {
    expect(parseSubmissionsRequest(withField(field, value)).ok).toBe(true);
  });

  it.each([
    ["no uuid", "id", "s1"],
    ["no id", "id", undefined],
    ["no time", "submitted_at", undefined],
    ["a date without a time", "submitted_at", "2026-12-05"],
    ["a time without a zone", "submitted_at", "2026-12-05T10:15:30"],
    ["a day that does not exist", "submitted_at", "2026-02-30T10:00:00Z"],
    ["a time as a number", "submitted_at", 1764929730000],
    ["an unknown site", "site", "hackerrank"],
    ["an unknown verdict", "status", "Accepted"],
    ["an empty LeetCode id", "external_id", ""],
    ["a LeetCode id as a number", "external_id", 1458822731],
    ["a LeetCode id over the limit", "external_id", "1".repeat(101)],
    ["a language over the limit", "language", "l".repeat(51)],
    ["code that is no text", "code", 42],
    ["negative runtime", "runtime_ms", -1],
    ["fractional memory", "memory_kb", 1.5],
    ["runtime as text", "runtime_ms", "4 ms"],
    ["a percentile over 100", "runtime_percentile", 100.1],
    ["a percentile below 0", "memory_percentile", -0.5],
    ["a percentile as text", "memory_percentile", "50"],
    ["more tests passed than run", "passed_tests", 64],
    ["negative tests", "total_tests", -1],
    ["an output that is no text", "actual_output", ["[]"]],
  ])("refuses %s", (_, field, value) => {
    expect(parseSubmissionsRequest(withField(field, value)).ok).toBe(false);
  });

  it.each([
    ["no body", null],
    ["no attempt id", { submissions: [submission()] }],
    ["an attempt id that is no uuid", { attempt_id: "a1", submissions: [submission()] }],
    ["no list", { attempt_id: ATTEMPT_ID, submissions: submission() }],
    ["an empty list", body([])],
    ["51 Submissions", body(Array.from({ length: 51 }, submission))],
    ["one id twice", body([submission(), { ...accepted(), id: SUBMISSION_ID }])],
    ["a Submission that is no object", body(["x"])],
  ])("refuses %s", (_, input) => {
    expect(parseSubmissionsRequest(input).ok).toBe(false);
  });

  it("names the Submission and field that is wrong", () => {
    expect(
      parseSubmissionsRequest(body([accepted(), { ...submission(), runtime_ms: -1 }])),
    ).toEqual({ ok: false, error: "submissions[1].runtime_ms must be a whole number from 0" });
  });
});

describe("parseAttemptRequest with Submissions", () => {
  const attemptBody = (extra: Record<string, unknown> = {}) => ({
    problem: {
      id: "0b6f1c1e-2c4f-4c55-9d43-6f1f1a3c9e01",
      facts: {
        site: "leetcode",
        slug: "two-sum",
        name: "Two Sum",
        number: 1,
        difficulty: "Easy",
        topic: null,
        url: "https://leetcode.com/problems/two-sum/",
      },
      topic_id: null,
      difficulty: null,
    },
    attempt: {
      id: ATTEMPT_ID,
      attempted_on: "2026-12-05",
      time_taken_min: 17,
      solved: "Yes",
      redo_on: null,
      reflection: null,
    },
    ...extra,
  });

  it("has no Submissions when the body has none", () => {
    const result = parseAttemptRequest(attemptBody());
    expect(result.ok && "submissions" in result.value).toBe(false);
  });

  it("reads the Submissions sent with the Attempt", () => {
    const result = parseAttemptRequest(attemptBody({ submissions: [submission(), accepted()] }));
    expect(result).toMatchObject({ ok: true, value: { submissions: [submission(), accepted()] } });
  });

  it("takes an empty list", () => {
    const result = parseAttemptRequest(attemptBody({ submissions: [] }));
    expect(result).toMatchObject({ ok: true, value: { submissions: [] } });
  });

  it.each([
    ["no list", { submissions: "x" }],
    ["51 Submissions", { submissions: Array.from({ length: 51 }, submission) }],
    ["a faulty Submission", { submissions: [{ ...submission(), status: "AC" }] }],
  ])("refuses %s", (_, extra) => {
    expect(parseAttemptRequest(attemptBody(extra)).ok).toBe(false);
  });
});
