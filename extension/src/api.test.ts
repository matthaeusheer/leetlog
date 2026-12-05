import { describe, expect, it } from "vitest";
import { appendSubmissions, askLeetlog } from "./api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A fetch that answers once with `answer` and records what it was asked. */
function fakeFetch(answer: Response | Error) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { fetcher, calls };
}

const context = {
  problems: [{ id: "p1", name: "Two Sum", leetcode_number: 1, difficulty: "Easy", topic_id: "t1" }],
  topics: [{ id: "t1", name: "Arrays & Hashing", hue: 25 }],
  canCreateProblem: true,
};

const ORIGIN = "https://leetlog.dev";

describe("asking LeetLog for the context", () => {
  it("sends the session cookie and answers the user's Problems and Topics", async () => {
    const { fetcher, calls } = fakeFetch(json(200, context));
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "ok",
      value: context,
    });
    expect(calls[0]?.url).toBe("https://leetlog.dev/api/extension/context");
    expect(calls[0]?.init).toMatchObject({ credentials: "include", method: "GET" });
  });

  it.each([
    [401, { error: "Log in", code: "signed_out" }, { kind: "signed_out" }],
    [403, { error: "Read-only", code: "read_only" }, { kind: "read_only" }],
    [402, { error: "Limit", code: "limit" }, { kind: "limit" }],
    [
      400,
      { error: "attempt.id must be a uuid", code: "invalid" },
      {
        kind: "invalid",
        error: "attempt.id must be a uuid",
      },
    ],
    [
      403,
      { error: "Not from an extension", code: "forbidden_origin" },
      {
        kind: "server",
        error: "Not from an extension",
      },
    ],
    [500, { error: "Database down" }, { kind: "server", error: "Database down" }],
  ])("maps %i %o", async (status, body, expected) => {
    const { fetcher } = fakeFetch(json(status, body));
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: fetcher })).toEqual(
      expected,
    );
  });

  it("reads a redirect (to Log in) as signed out", async () => {
    const redirect = { type: "opaqueredirect", status: 0 } as Response;
    const { fetcher } = fakeFetch(redirect);
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "signed_out",
    });
  });

  it("reads an answer that is not the contract's as a server error", async () => {
    const { fetcher } = fakeFetch(new Response("<html>Not found</html>", { status: 404 }));
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "server",
      error: "LeetLog answered 404",
    });
    const { fetcher: odd } = fakeFetch(json(200, { problems: "no" }));
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: odd })).toMatchObject({
      kind: "server",
    });
  });

  it("reads no answer at all as a network error", async () => {
    const { fetcher } = fakeFetch(new TypeError("Failed to fetch"));
    expect(await askLeetlog({ type: "context" }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "network",
    });
  });
});

describe("saving an Attempt", () => {
  const body = {
    problem: {
      id: "11111111-1111-4111-8111-111111111111",
      facts: {
        site: "leetcode" as const,
        slug: "two-sum",
        name: "Two Sum",
        number: 1,
        difficulty: "Easy" as const,
        topic: "Arrays & Hashing",
        url: "https://leetcode.com/problems/two-sum/",
      },
      topic_id: null,
      difficulty: null,
    },
    attempt: {
      id: "22222222-2222-4222-8222-222222222222",
      attempted_on: "2026-12-05",
      time_taken_min: 20,
      solved: "Yes" as const,
      redo_on: null,
      reflection: null,
    },
  };

  it("posts the body as JSON with the session cookie", async () => {
    const saved = { problemId: "p1", attemptId: body.attempt.id, created: false };
    const { fetcher, calls } = fakeFetch(json(200, saved));
    expect(await askLeetlog({ type: "save", body }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "ok",
      value: saved,
    });
    expect(calls[0]?.url).toBe("https://leetlog.dev/api/extension/attempts");
    expect(calls[0]?.init).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual(body);
  });

  it("maps the Problem limit", async () => {
    const { fetcher } = fakeFetch(json(402, { error: "Limit reached", code: "limit" }));
    expect(await askLeetlog({ type: "save", body }, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "limit",
    });
  });
});

describe("appending Submissions to a saved Attempt", () => {
  const body = { attempt_id: "22222222-2222-4222-8222-222222222222", submissions: [] };

  it("posts them as JSON with the session cookie", async () => {
    const { fetcher, calls } = fakeFetch(json(200, { attemptId: body.attempt_id }));
    expect(await appendSubmissions(body, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "ok",
      value: { attemptId: body.attempt_id },
    });
    expect(calls[0]?.url).toBe("https://leetlog.dev/api/extension/submissions");
    expect(calls[0]?.init).toMatchObject({ method: "POST", credentials: "include" });
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual(body);
  });

  it("maps a full Attempt as invalid, with LeetLog's words", async () => {
    const error = "An attempt holds at most 50 submissions.";
    const { fetcher } = fakeFetch(json(400, { error, code: "invalid" }));
    expect(await appendSubmissions(body, { origin: ORIGIN, fetch: fetcher })).toEqual({
      kind: "invalid",
      error,
    });
  });

  it("reads an answer that is not the contract's as a server error", async () => {
    const { fetcher } = fakeFetch(json(200, { ok: true }));
    expect(await appendSubmissions(body, { origin: ORIGIN, fetch: fetcher })).toMatchObject({
      kind: "server",
    });
  });
});
