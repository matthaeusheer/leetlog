import { describe, expect, it } from "vitest";
import { createIssue, GitHubError, uploadScreenshot } from "./github";

type Call = { url: string; init: RequestInit };

function fakeFetch(status: number, body: unknown) {
  const calls: Call[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

const issue = {
  token: "ghp_test",
  repo: "octo/app",
  title: "Blank graph",
  body: "It is blank.",
  labels: ["customer-feedback", "bug"],
};

describe("createIssue", () => {
  it("posts the issue to the repo and returns its number and URL", async () => {
    const { fetch, calls } = fakeFetch(201, {
      number: 431,
      html_url: "https://github.com/octo/app/issues/431",
    });
    expect(await createIssue(issue, fetch)).toEqual({
      number: 431,
      url: "https://github.com/octo/app/issues/431",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.github.com/repos/octo/app/issues");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.headers).toMatchObject({
      Authorization: "Bearer ghp_test",
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      title: "Blank graph",
      body: "It is blank.",
      labels: ["customer-feedback", "bug"],
    });
  });

  it("assigns the given logins", async () => {
    const { fetch, calls } = fakeFetch(201, {
      number: 1,
      html_url: "https://github.com/octo/app/issues/1",
    });
    await createIssue({ ...issue, assignees: ["octocat"] }, fetch);
    expect(JSON.parse(String(calls[0].init.body)).assignees).toEqual(["octocat"]);
  });

  it.each([
    [401, "unauthorized"],
    [403, "forbidden"],
    [404, "not_found"],
    [422, "invalid"],
    [500, "unavailable"],
  ] as const)("maps HTTP %i to %s", async (status, code) => {
    const { fetch } = fakeFetch(status, { message: "nope" });
    const error = await createIssue(issue, fetch).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GitHubError);
    expect(error).toMatchObject({ code, status });
  });

  it("maps a network failure to unavailable", async () => {
    const fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof globalThis.fetch;
    await expect(createIssue(issue, fetch)).rejects.toMatchObject({ code: "unavailable" });
  });

  it("refuses a reply without an issue number or URL", async () => {
    const { fetch } = fakeFetch(201, { id: 1 });
    await expect(createIssue(issue, fetch)).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("refuses a malformed repo before calling GitHub", async () => {
    const { fetch, calls } = fakeFetch(201, {});
    await expect(createIssue({ ...issue, repo: "../evil" }, fetch)).rejects.toBeInstanceOf(
      GitHubError,
    );
    expect(calls).toHaveLength(0);
  });
});

/** Answers by `METHOD path`, in order per route; records every call. */
function scriptedFetch(routes: Record<string, [number, unknown][]>) {
  const calls: { route: string; body: unknown }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    const route = `${init?.method ?? "GET"} ${String(url).replace("https://api.github.com", "")}`;
    calls.push({ route, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const answer = routes[route]?.shift();
    if (!answer) throw new Error(`unexpected ${route}`);
    return new Response(JSON.stringify(answer[1]), { status: answer[0] });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

describe("uploadScreenshot", () => {
  const path = "2026-12/0b5e1a52-58c4-4f39-9bb2-3d4a0f8f2c11.webp";
  const shot = { token: "ghp_test", repo: "octo/app", path, bytes: new Uint8Array([1, 2, 3]) };
  const contents = `PUT /repos/octo/app/contents/${path}`;
  const pinned = (commit: string) => `https://raw.githubusercontent.com/octo/app/${commit}/${path}`;

  it("commits to the existing branch and returns a URL pinned to that commit", async () => {
    const { fetch, calls } = scriptedFetch({ [contents]: [[201, { commit: { sha: "c1" } }]] });
    expect(await uploadScreenshot(shot, fetch)).toBe(pinned("c1"));
    expect(calls[0].body).toEqual({
      message: "Feedback screenshot",
      content: "AQID",
      branch: "feedback-assets",
    });
  });

  it("creates the branch from an empty history on the first upload", async () => {
    const { fetch, calls } = scriptedFetch({
      [contents]: [[404, { message: "Branch feedback-assets not found" }]],
      "GET /repos/octo/app/git/ref/heads/feedback-assets": [[404, {}]],
      "POST /repos/octo/app/git/blobs": [[201, { sha: "b1" }]],
      "POST /repos/octo/app/git/trees": [[201, { sha: "t1" }]],
      "POST /repos/octo/app/git/commits": [[201, { sha: "c0" }]],
      "POST /repos/octo/app/git/refs": [[201, { ref: "refs/heads/feedback-assets" }]],
    });
    expect(await uploadScreenshot(shot, fetch)).toBe(pinned("c0"));
    const commit = calls.find((c) => c.route.endsWith("/git/commits"));
    expect(commit?.body).toMatchObject({ tree: "t1", parents: [] });
    const tree = calls.find((c) => c.route.endsWith("/git/trees"))?.body as {
      tree: { path: string }[];
    };
    expect(tree.tree.map((entry) => entry.path)).toEqual(["README.md", "vercel.json", path]);
  });

  it("tries once more when the branch moved under it", async () => {
    const { fetch } = scriptedFetch({
      [contents]: [
        [409, { message: "conflict" }],
        [201, { commit: { sha: "c2" } }],
      ],
    });
    expect(await uploadScreenshot(shot, fetch)).toBe(pinned("c2"));
  });

  it("does not create the branch when it exists and the write failed for another reason", async () => {
    const { fetch, calls } = scriptedFetch({
      [contents]: [[422, { message: "invalid" }]],
      "GET /repos/octo/app/git/ref/heads/feedback-assets": [[200, { object: { sha: "x" } }]],
    });
    await expect(uploadScreenshot(shot, fetch)).rejects.toMatchObject({ code: "invalid" });
    expect(calls.some((c) => c.route.endsWith("/git/refs"))).toBe(false);
  });

  it("refuses a path outside the screenshot layout before calling GitHub", async () => {
    const { fetch, calls } = scriptedFetch({});
    await expect(
      uploadScreenshot({ ...shot, path: "../main/x.png" }, fetch),
    ).rejects.toBeInstanceOf(GitHubError);
    expect(calls).toHaveLength(0);
  });
});
