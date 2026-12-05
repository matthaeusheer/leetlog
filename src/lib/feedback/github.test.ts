import { describe, expect, it } from "vitest";
import { createIssue, GitHubError } from "./github";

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
