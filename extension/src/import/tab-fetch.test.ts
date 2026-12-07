import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchNeetcode,
  fetchSubmissions,
  readTabFetch,
  submissionsUrl,
  TAB_ANSWER_MS,
  withinTime,
} from "./tab-fetch";

describe("readTabFetch: what the background may ask a leetcode.com tab", () => {
  const own = { id: "ext" };

  it("reads a ping and a page of submissions, from this Extension only", () => {
    expect(readTabFetch({ type: "import-ping" }, own, "ext")).toEqual({ type: "import-ping" });
    expect(readTabFetch({ type: "import-page", offset: 40 }, own, "ext")).toEqual({
      type: "import-page",
      offset: 40,
    });
    expect(readTabFetch({ type: "import-page", offset: 40 }, { id: "other" }, "ext")).toBeNull();
  });

  it("asks for nothing but a page at a whole offset", () => {
    for (const offset of [-20, 1.5, "0", Number.NaN, undefined])
      expect(readTabFetch({ type: "import-page", offset }, own, "ext")).toBeNull();
    expect(readTabFetch({ type: "import-page", offset: 0, url: "/graphql" }, own, "ext")).toEqual({
      type: "import-page",
      offset: 0,
    });
  });
});

describe("fetchSubmissions: one page of LeetCode's own history list", () => {
  it("GETs /api/submissions/ 20 at a time, with the session cookie", async () => {
    expect(submissionsUrl(40)).toBe(
      "https://leetcode.com/api/submissions/?offset=40&limit=20&lastkey=",
    );
    const calls: [string, RequestInit | undefined][] = [];
    const page = await fetchSubmissions(40, async (url, init) => {
      calls.push([String(url), init]);
      return new Response(JSON.stringify({ submissions_dump: [], has_next: false }), {
        status: 200,
      });
    });
    expect(calls).toEqual([
      [submissionsUrl(40), { method: "GET", credentials: "include", cache: "no-store" }],
    ]);
    expect(page).toEqual({ status: 200, body: { submissions_dump: [], has_next: false } });
  });

  it("gives the status with no body when the answer is not JSON", async () => {
    const page = await fetchSubmissions(0, async () => new Response("<html>", { status: 403 }));
    expect(page).toEqual({ status: 403, body: null });
  });
});

describe("readTabFetch: what the background may ask a neetcode.io tab", () => {
  const own = { id: "ext" };
  const ask = (call: unknown) => readTabFetch({ type: "import-neetcode", call }, own, "ext");

  it("reads the three read calls only", () => {
    expect(ask({ fn: "streak" })).toEqual({ type: "import-neetcode", call: { fn: "streak" } });
    expect(ask({ fn: "day", date: "2026-08-04" })).toEqual({
      type: "import-neetcode",
      call: { fn: "day", date: "2026-08-04" },
    });
    expect(ask({ fn: "problem", problemId: "duplicate-integer" })).toEqual({
      type: "import-neetcode",
      call: { fn: "problem", problemId: "duplicate-integer" },
    });
    for (const call of [
      { fn: "day", date: "yesterday" },
      { fn: "problem", problemId: "../markProblemComplete" },
      { fn: "problem", problemId: "" },
      { fn: "markProblemComplete" },
      null,
    ])
      expect(ask(call)).toBeNull();
    expect(readTabFetch({ type: "import-neetcode", call: { fn: "streak" } }, {}, "ext")).toBeNull();
  });
});

describe("fetchNeetcode: one NeetCode read call, with the tab's token", () => {
  const keeper = (token: string | null) => {
    const refused: string[] = [];
    return {
      refused,
      keeper: {
        get: async () => token,
        refused: (t: string) => void refused.push(t),
      },
    };
  };

  it("POSTs the call with the Bearer token", async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetcher = async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push([String(url), init]);
      return new Response(JSON.stringify({ data: { activityByDate: {} } }), { status: 200 });
    };
    const { keeper: k } = keeper("tok");
    expect(await fetchNeetcode({ fn: "streak" }, k, fetcher)).toEqual({
      status: 200,
      body: { data: { activityByDate: {} } },
    });
    await fetchNeetcode({ fn: "day", date: "2026-08-04" }, k, fetcher);
    await fetchNeetcode({ fn: "problem", problemId: "duplicate-integer" }, k, fetcher);
    const post = (body: string) => ({
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
      body,
      cache: "no-store",
    });
    expect(calls).toEqual([
      [
        "https://neetcode.io/api/callableFunctionHttp",
        post('{"data":{"functionId":"getUserStreakData"}}'),
      ],
      [
        "https://neetcode.io/api/callableFunctionHttp",
        post('{"data":{"functionId":"getUserDailyActivity","date":"2026-08-04"}}'),
      ],
      [
        "https://neetcode.io/api/getProblemMetadataFunctionHttp",
        post('{"data":{"problemId":"duplicate-integer"}}'),
      ],
    ]);
  });

  it("answers 401 without calling when there is no token, and drops a refused one", async () => {
    let called = 0;
    const fetcher = async () => {
      called++;
      return new Response("{}", { status: 401 });
    };
    const none = keeper(null);
    expect(await fetchNeetcode({ fn: "streak" }, none.keeper, fetcher)).toEqual({
      status: 401,
      body: null,
    });
    expect(called).toBe(0);

    const stale = keeper("old");
    expect((await fetchNeetcode({ fn: "streak" }, stale.keeper, fetcher)).status).toBe(401);
    expect(stale.refused).toEqual(["old"]);
  });
});

describe("withinTime: a tab's answer, or a failure once it takes too long", () => {
  afterEach(() => vi.useRealTimers());

  it("passes an answer that comes in time", async () => {
    await expect(withinTime(Promise.resolve(7), 1000)).resolves.toBe(7);
  });

  it("rejects once the tab took too long, so the read ends with Retry instead of hanging", async () => {
    vi.useFakeTimers();
    const late = withinTime(new Promise(() => {}), TAB_ANSWER_MS);
    const settled = expect(late).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(TAB_ANSWER_MS);
    await settled;
  });
});
