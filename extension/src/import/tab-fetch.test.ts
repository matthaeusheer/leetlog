import { describe, expect, it } from "vitest";
import { fetchSubmissions, readTabFetch, submissionsUrl } from "./tab-fetch";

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
