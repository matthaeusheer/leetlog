/**
 * The few GitHub REST calls Feedback needs (ADR 0024). `fetch` is injected so
 * tests can stand in for GitHub; the token never leaves the server.
 */

export type GitHubErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "invalid"
  | "unavailable"
  | "invalid_response"
  | "bad_repo";

export class GitHubError extends Error {
  constructor(
    readonly code: GitHubErrorCode,
    readonly status?: number,
  ) {
    super(`GitHub request failed: ${code}${status ? ` (${status})` : ""}`);
    this.name = "GitHubError";
  }
}

const API = "https://api.github.com";
const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

function codeFor(status: number): GitHubErrorCode {
  if (status === 401) return "unauthorized";
  if (status === 403 || status === 429) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 422) return "invalid";
  return "unavailable";
}

export type NewIssue = {
  token: string;
  /** `owner/name`. */
  repo: string;
  title: string;
  body: string;
  labels: string[];
};

export async function createIssue(
  { token, repo, title, body, labels }: NewIssue,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<{ number: number; url: string }> {
  if (!REPO.test(repo) || repo.includes("..")) throw new GitHubError("bad_repo");
  let response: Response;
  try {
    response = await fetch(`${API}/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, body, labels }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new GitHubError("unavailable");
  }
  if (!response.ok) throw new GitHubError(codeFor(response.status), response.status);
  const data = (await response.json().catch(() => null)) as {
    number?: unknown;
    html_url?: unknown;
  } | null;
  if (typeof data?.number !== "number" || typeof data.html_url !== "string")
    throw new GitHubError("invalid_response", response.status);
  return { number: data.number, url: data.html_url };
}
