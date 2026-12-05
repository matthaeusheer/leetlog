import { describe, expect, it } from "vitest";
import { DemoUnavailableError } from "@/lib/demo/token-cache";
import type { Attempt, Problem } from "@/lib/types";
import {
  type AttemptStore,
  appendSubmissions,
  authorize,
  checkWriteRequest,
  contextBody,
  logAttempt,
  respond,
  type StoredSubmission,
  type SubmissionRow,
  type SubmissionStore,
} from "./api";
import type { AttemptRequest } from "./attempt-request";
import type { SubmissionInput } from "./submission-request";

const NEW_ID = "0b6f1c1e-2c4f-4c55-9d43-6f1f1a3c9e01";
const ATTEMPT_ID = "6a1e9d3b-8f5c-4e2a-b1d7-2c9e4f0a7b12";
const TOPIC_ID = "f3c2b1a0-9d8e-4f7a-8b6c-5d4e3f2a1b0c";
const OTHER_TOPIC = "aaaaaaaa-9d8e-4f7a-8b6c-5d4e3f2a1b0c";

function request(overrides: Partial<AttemptRequest["problem"]["facts"]> = {}): AttemptRequest {
  return {
    problem: {
      id: NEW_ID,
      facts: {
        site: "neetcode",
        slug: "two-integer-sum",
        name: "Two Sum",
        number: 1,
        difficulty: "Easy",
        topic: "Arrays & Hashing",
        url: "https://leetcode.com/problems/two-sum/",
        ...overrides,
      },
      topic_id: TOPIC_ID,
      difficulty: null,
    },
    attempt: {
      id: ATTEMPT_ID,
      attempted_on: "2026-12-05",
      time_taken_min: 17,
      solved: "Yes",
      redo_on: null,
      reflection: "Complements in a map.",
    },
  };
}

type Saved = { problem?: Problem; attempt: Attempt };
type DbError = { message: string; code?: string; hint?: string | null };

/** Submissions over an in-memory table; `fail` answers every insert with that error. */
function fakeSubmissions(
  stored: StoredSubmission[] = [],
  fail: DbError | null = null,
  attempts: string[] = [ATTEMPT_ID],
) {
  const inserted: SubmissionRow[][] = [];
  const store: SubmissionStore = {
    attemptExists: async (id) => attempts.includes(id),
    storedSubmissions: async (ids, externalIds) =>
      stored.filter(
        (row) =>
          ids.includes(row.id) ||
          (row.external_id !== null && externalIds.includes(row.external_id)),
      ),
    insertSubmissions: async (rows) => {
      inserted.push(rows);
      return fail;
    },
  };
  return { store, inserted };
}

/** A store over an in-memory list; `fail` answers every save with that error. */
function fakeStore(
  problems: { id: string; name: string; leetcode_number: number | null }[],
  fail: { message: string; code?: string; hint?: string | null; orphan?: boolean } | null = null,
) {
  const saved: Saved[] = [];
  const store: AttemptStore = {
    ...fakeSubmissions().store,
    problems: async () => problems,
    topicIds: async () => [TOPIC_ID],
    saveAttempt: async (attempt) => {
      saved.push({ attempt });
      return fail;
    },
    saveProblemWithAttempt: async (problem, attempt) => {
      saved.push({ problem, attempt });
      return fail;
    },
  };
  return { store, saved };
}

describe("checkWriteRequest", () => {
  const json = "application/json";
  it.each([
    ["chrome-extension://abcdefghijklmnop", json],
    ["chrome-extension://abc", "application/json; charset=utf-8"],
    ["chrome-extension://abc", "Application/JSON"],
  ])("lets %s with %s through", (origin, contentType) => {
    expect(checkWriteRequest({ origin, contentType })).toBeNull();
  });

  it.each([
    [null],
    ["https://leetlog.dev"],
    ["https://evil.example"],
    ["moz-extension://abc"],
    ["null"],
    ["https://chrome-extension://abc"],
  ])("refuses the origin %s", (origin) => {
    expect(checkWriteRequest({ origin, contentType: json })).toEqual({
      status: 403,
      body: { error: expect.any(String), code: "forbidden_origin" },
    });
  });

  it.each([[null], ["text/plain"], ["application/x-www-form-urlencoded"], ["multipart/form-data"]])(
    "refuses the content type %s",
    (contentType) => {
      expect(checkWriteRequest({ origin: "chrome-extension://abc", contentType })).toEqual({
        status: 400,
        body: { error: expect.any(String), code: "invalid" },
      });
    },
  );
});

describe("authorize", () => {
  const user = { kind: "user" as const, id: "u1" };

  it("hands over a signed-in user", async () => {
    expect(await authorize(async () => user)).toEqual({ ok: true, viewer: user });
  });

  it("answers 401 when nobody is signed in", async () => {
    expect(await authorize(async () => null)).toEqual({
      ok: false,
      answer: { status: 401, body: { error: expect.any(String), code: "signed_out" } },
    });
  });

  it.each([
    ["the Demo viewer", async () => ({ kind: "demo" as const })],
    [
      "a Demo that cannot sign in",
      async (): Promise<{ kind: "demo" }> => {
        throw new DemoUnavailableError();
      },
    ],
  ])("answers 403 read_only for %s", async (_, load) => {
    expect(await authorize(load)).toEqual({
      ok: false,
      answer: { status: 403, body: { error: expect.any(String), code: "read_only" } },
    });
  });

  it("answers 500 when the session cannot be read", async () => {
    const result = await authorize(async () => {
      throw new Error("Auth is down");
    });
    expect(result).toEqual({
      ok: false,
      answer: { status: 500, body: { error: expect.any(String), code: "server_error" } },
    });
  });
});

describe("logAttempt", () => {
  it("adds the Attempt to the Problem with the same number, ignoring the body's Topic and Difficulty", async () => {
    const { store, saved } = fakeStore([
      { id: "mine", name: "Two Sum (hash map)", leetcode_number: 1 },
    ]);
    const result = await logAttempt(store, request());
    expect(result).toEqual({
      status: 200,
      body: { problemId: "mine", attemptId: ATTEMPT_ID, created: false },
    });
    expect(saved).toEqual([
      {
        attempt: expect.objectContaining({
          id: ATTEMPT_ID,
          problem_id: "mine",
          attempted_on: "2026-12-05",
          time_taken_min: 17,
          solved: "Yes",
          redo_on: null,
          review_on: null,
          reflection: "Complements in a map.",
        }),
      },
    ]);
  });

  it("matches a Problem without a number by name", async () => {
    const { store } = fakeStore([{ id: "mine", name: "two sum", leetcode_number: null }]);
    const result = await logAttempt(store, request({ number: null }));
    expect(result.body).toMatchObject({ problemId: "mine", created: false });
  });

  it("creates the Problem from the facts when the user has none like it", async () => {
    const { store, saved } = fakeStore([
      { id: "x", name: "Valid Parentheses", leetcode_number: 20 },
    ]);
    const result = await logAttempt(store, request());
    expect(result).toEqual({
      status: 200,
      body: { problemId: NEW_ID, attemptId: ATTEMPT_ID, created: true },
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]?.problem).toMatchObject({
      id: NEW_ID,
      name: "Two Sum",
      leetcode_number: 1,
      url: "https://leetcode.com/problems/two-sum/",
      topic_id: TOPIC_ID,
      // The body's difficulty is null: the page's stands.
      difficulty: "Easy",
      solved_before: null,
    });
    expect(saved[0]?.attempt.problem_id).toBe(NEW_ID);
  });

  it("prefers the body's Difficulty for a new Problem", async () => {
    const { store, saved } = fakeStore([]);
    const body = request();
    body.problem.difficulty = "Hard";
    await logAttempt(store, body);
    expect(saved[0]?.problem?.difficulty).toBe("Hard");
  });

  it("reports a repeated request for the Problem it created as created, without a second Problem", async () => {
    // The first try created the Problem under the client's id; its answer was lost.
    const { store, saved } = fakeStore([{ id: NEW_ID, name: "Two Sum", leetcode_number: 1 }]);
    const result = await logAttempt(store, request());
    expect(result.body).toEqual({ problemId: NEW_ID, attemptId: ATTEMPT_ID, created: true });
    expect(saved[0]?.problem).toBeUndefined();
  });

  it("refuses a Topic that is not the user's for a new Problem", async () => {
    const { store, saved } = fakeStore([]);
    const body = request();
    body.problem.topic_id = OTHER_TOPIC;
    const result = await logAttempt(store, body);
    expect(result).toEqual({ status: 400, body: { error: expect.any(String), code: "invalid" } });
    expect(saved).toEqual([]);
  });

  it("creates a new Problem without a Topic", async () => {
    const { store, saved } = fakeStore([]);
    const body = request();
    body.problem.topic_id = null;
    expect((await logAttempt(store, body)).status).toBe(200);
    expect(saved[0]?.problem?.topic_id).toBeNull();
  });

  it("answers 402 when the database refuses a new Problem over the limit", async () => {
    const { store } = fakeStore([], {
      message: "problem_limit_reached",
      code: "P0001",
      hint: "problem_limit_reached",
    });
    expect(await logAttempt(store, request())).toEqual({
      status: 402,
      body: { error: expect.any(String), code: "limit" },
    });
  });

  it.each([
    ["a check constraint", "23514"],
    ["a missing row it refers to", "23503"],
    ["a malformed value", "22P02"],
  ])("answers 400 when the database refuses %s", async (_, code) => {
    const { store } = fakeStore([], { message: "refused", code });
    expect(await logAttempt(store, request())).toEqual({
      status: 400,
      body: { error: expect.any(String), code: "invalid" },
    });
  });

  it("answers 500 for any other refusal", async () => {
    const { store } = fakeStore([{ id: "mine", name: "Two Sum", leetcode_number: 1 }], {
      message: "connection reset",
    });
    expect(await logAttempt(store, request())).toEqual({
      status: 500,
      body: { error: "connection reset", code: "server_error" },
    });
  });
});

describe("logAttempt when the database disagrees with the match", () => {
  it("logs to the Problem another request created a moment earlier", async () => {
    // Two panels saved the same new Problem at once: this insert lost on the unique number.
    let problems: { id: string; name: string; leetcode_number: number | null }[] = [];
    const saved: Saved[] = [];
    const store: AttemptStore = {
      ...fakeSubmissions().store,
      problems: async () => problems,
      topicIds: async () => [TOPIC_ID],
      saveProblemWithAttempt: async (problem, attempt) => {
        saved.push({ problem, attempt });
        problems = [{ id: "theirs", name: "Two Sum", leetcode_number: 1 }];
        return { message: "duplicate key", code: "23505" };
      },
      saveAttempt: async (attempt) => {
        saved.push({ attempt });
        return null;
      },
    };
    expect(await logAttempt(store, request())).toEqual({
      status: 200,
      body: { problemId: "theirs", attemptId: ATTEMPT_ID, created: false },
    });
    expect(saved.at(-1)).toEqual({ attempt: expect.objectContaining({ problem_id: "theirs" }) });
  });

  it("answers 500 when a duplicate still matches nothing", async () => {
    const { store } = fakeStore([], { message: "duplicate key", code: "23505" });
    expect((await logAttempt(store, request())).status).toBe(500);
  });

  it("refuses a new Problem id that is another of the user's Problems", async () => {
    const { store, saved } = fakeStore([
      { id: NEW_ID, name: "Valid Parentheses", leetcode_number: 20 },
    ]);
    expect(await logAttempt(store, request())).toEqual({
      status: 400,
      body: { error: expect.any(String), code: "invalid" },
    });
    expect(saved).toEqual([]);
  });
});

const SUBMISSION_ID = "9c2d4e6f-1a3b-4c5d-8e7f-0a1b2c3d4e5f";
const OTHER_ATTEMPT = "7b2f0e4c-9a6d-4f3b-82e8-3d0f5a1b8c23";

function submission(overrides: Partial<SubmissionInput> = {}): SubmissionInput {
  return {
    id: SUBMISSION_ID,
    submitted_at: "2026-12-05T10:15:30.000Z",
    site: "leetcode",
    external_id: "1458822731",
    status: "wrong_answer",
    language: "python3",
    code: "class Solution: ...",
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
    ...overrides,
  };
}

const second = () =>
  submission({ id: "1f2e3d4c-5b6a-4978-8a7b-6c5d4e3f2a1b", external_id: "1458822999" });
const inAttempt = (input: SubmissionInput) => ({ ...input, attempt_id: ATTEMPT_ID });

/** An Attempt store for the user's "Two Sum", its Submissions in `submissions`. */
function attemptStoreWith(submissions: ReturnType<typeof fakeSubmissions>) {
  const { store, saved } = fakeStore([{ id: "mine", name: "Two Sum", leetcode_number: 1 }]);
  return { store: { ...store, ...submissions.store }, saved };
}

describe("logAttempt with Submissions", () => {
  it("saves the Submissions in the Attempt it logged", async () => {
    const submissions = fakeSubmissions();
    const { store, saved } = attemptStoreWith(submissions);
    const result = await logAttempt(store, { ...request(), submissions: [submission(), second()] });
    expect(result).toEqual({
      status: 200,
      body: { problemId: "mine", attemptId: ATTEMPT_ID, created: false },
    });
    expect(saved).toHaveLength(1);
    expect(submissions.inserted).toEqual([[inAttempt(submission()), inAttempt(second())]]);
  });

  it("saves the Attempt alone when it has no Submissions", async () => {
    for (const body of [request(), { ...request(), submissions: [] }]) {
      const submissions = fakeSubmissions();
      const { store, saved } = attemptStoreWith(submissions);
      expect((await logAttempt(store, body)).status).toBe(200);
      expect(saved).toHaveLength(1);
      expect(submissions.inserted).toEqual([]);
    }
  });

  it("skips Submissions a retry already stored, by id or LeetCode id", async () => {
    const third = submission({ id: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d", external_id: null });
    const submissions = fakeSubmissions([
      { id: SUBMISSION_ID, site: "leetcode", external_id: "1458822731" },
      // The same LeetCode submit, stored by another request under another id.
      { id: "ffffffff-6e7f-4a8b-9c0d-1e2f3a4b5c6d", site: "leetcode", external_id: "1458822999" },
    ]);
    const { store } = attemptStoreWith(submissions);
    const result = await logAttempt(store, {
      ...request(),
      submissions: [submission(), second(), third],
    });
    expect(result.status).toBe(200);
    expect(submissions.inserted).toEqual([[inAttempt(third)]]);
  });

  it("keeps a NeetCode row with the same id apart", async () => {
    const submissions = fakeSubmissions([
      { id: "ffffffff-6e7f-4a8b-9c0d-1e2f3a4b5c6d", site: "neetcode", external_id: "1458822731" },
    ]);
    const { store } = attemptStoreWith(submissions);
    await logAttempt(store, { ...request(), submissions: [submission()] });
    expect(submissions.inserted).toEqual([[inAttempt(submission())]]);
  });

  it("sends a LeetCode id the request repeats once", async () => {
    const submissions = fakeSubmissions();
    const { store } = attemptStoreWith(submissions);
    const twin = submission({ id: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d" });
    await logAttempt(store, { ...request(), submissions: [submission(), twin] });
    expect(submissions.inserted).toEqual([[inAttempt(submission())]]);
  });

  it("inserts nothing when every Submission is stored already", async () => {
    const submissions = fakeSubmissions([
      { id: SUBMISSION_ID, site: "leetcode", external_id: "1458822731" },
    ]);
    const { store } = attemptStoreWith(submissions);
    const result = await logAttempt(store, { ...request(), submissions: [submission()] });
    expect(result.status).toBe(200);
    expect(submissions.inserted).toEqual([]);
  });

  it("answers 400 when the Attempt would hold more than 50", async () => {
    const submissions = fakeSubmissions([], {
      message: "submission_limit_reached",
      code: "P0001",
      hint: "submission_limit_reached",
    });
    const { store } = attemptStoreWith(submissions);
    expect(await logAttempt(store, { ...request(), submissions: [submission()] })).toEqual({
      status: 400,
      body: { error: expect.stringMatching(/50/), code: "invalid" },
    });
  });

  it("answers 500 when the Submissions cannot be saved, so the Extension tries again", async () => {
    const submissions = fakeSubmissions([], { message: "connection reset" });
    const { store } = attemptStoreWith(submissions);
    expect(await logAttempt(store, { ...request(), submissions: [submission()] })).toEqual({
      status: 500,
      body: { error: "connection reset", code: "server_error" },
    });
  });

  it("saves no Submissions when the Attempt was refused", async () => {
    const submissions = fakeSubmissions();
    const { store: failing } = fakeStore([{ id: "mine", name: "Two Sum", leetcode_number: 1 }], {
      message: "refused",
      code: "23514",
    });
    const store = { ...failing, ...submissions.store };
    const result = await logAttempt(store, { ...request(), submissions: [submission()] });
    expect(result.status).toBe(400);
    expect(submissions.inserted).toEqual([]);
  });
});

describe("appendSubmissions", () => {
  it("adds the Submissions to the user's Attempt", async () => {
    const submissions = fakeSubmissions();
    const result = await appendSubmissions(submissions.store, {
      attempt_id: ATTEMPT_ID,
      submissions: [submission()],
    });
    expect(result).toEqual({ status: 200, body: { attemptId: ATTEMPT_ID } });
    expect(submissions.inserted).toEqual([[inAttempt(submission())]]);
  });

  it("refuses an Attempt that is not the user's, saving nothing", async () => {
    const submissions = fakeSubmissions();
    const result = await appendSubmissions(submissions.store, {
      attempt_id: OTHER_ATTEMPT,
      submissions: [submission()],
    });
    expect(result).toEqual({ status: 400, body: { error: expect.any(String), code: "invalid" } });
    expect(submissions.inserted).toEqual([]);
  });

  it("is safe to repeat", async () => {
    const submissions = fakeSubmissions([
      { id: SUBMISSION_ID, site: "leetcode", external_id: "1458822731" },
    ]);
    const result = await appendSubmissions(submissions.store, {
      attempt_id: ATTEMPT_ID,
      submissions: [submission()],
    });
    expect(result.status).toBe(200);
    expect(submissions.inserted).toEqual([]);
  });

  it("tries once more when another request stored the same LeetCode id in between", async () => {
    const stored: StoredSubmission[] = [];
    const inserted: SubmissionRow[][] = [];
    const store: SubmissionStore = {
      attemptExists: async () => true,
      storedSubmissions: async () => stored,
      insertSubmissions: async (rows) => {
        inserted.push(rows);
        if (inserted.length > 1) return null;
        stored.push({ id: "theirs", site: "leetcode", external_id: "1458822731" });
        return { message: "duplicate key", code: "23505" };
      },
    };
    const result = await appendSubmissions(store, {
      attempt_id: ATTEMPT_ID,
      submissions: [submission(), second()],
    });
    expect(result.status).toBe(200);
    expect(inserted).toEqual([
      [inAttempt(submission()), inAttempt(second())],
      [inAttempt(second())],
    ]);
  });
});

describe("contextBody", () => {
  const problems = [
    {
      id: "p1",
      name: "Two Sum",
      leetcode_number: 1,
      difficulty: "Easy" as const,
      topic_id: TOPIC_ID,
    },
  ];
  const topics = [{ id: TOPIC_ID, name: "Arrays & Hashing", hue: 245, position: 0 }];

  it("lists the Problems and Topics with only the fields the Extension reads", () => {
    expect(contextBody({ problems, topics, plan: "free" })).toEqual({
      problems,
      topics: [{ id: TOPIC_ID, name: "Arrays & Hashing", hue: 245 }],
      canCreateProblem: true,
    });
  });

  it("says no new Problem fits for a Free user at the limit", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ ...problems[0], id: `p${i}` }));
    const body = contextBody({ problems: many as typeof problems, topics, plan: "free" });
    expect(body.canCreateProblem).toBe(false);
    expect(
      contextBody({ problems: many as typeof problems, topics, plan: "pro" }).canCreateProblem,
    ).toBe(true);
  });
});

describe("respond", () => {
  it("answers JSON that no cache keeps", async () => {
    const response = respond({ status: 402, body: { error: "Full", code: "limit" } });
    expect(response.status).toBe(402);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toMatch(/^application\/json/);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(await response.json()).toEqual({ error: "Full", code: "limit" });
  });
});
