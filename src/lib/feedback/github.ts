/**
 * The few GitHub REST calls Feedback needs (ADR 0022). `fetch` is injected so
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
  /** GitHub logins to assign, so they get notified. */
  assignees?: string[];
};

/** One GitHub REST call: JSON in, JSON out; a non-2xx answer throws a `GitHubError`. */
async function call(
  fetch: typeof globalThis.fetch,
  token: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new GitHubError("unavailable");
  }
  if (!response.ok) throw new GitHubError(codeFor(response.status), response.status);
  return response.json().catch(() => null);
}

function checkRepo(repo: string) {
  if (!REPO.test(repo) || repo.includes("..")) throw new GitHubError("bad_repo");
}

export async function createIssue(
  { token, repo, title, body, labels, assignees = [] }: NewIssue,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<{ number: number; url: string }> {
  checkRepo(repo);
  const data = (await call(fetch, token, "POST", `/repos/${repo}/issues`, {
    title,
    body,
    labels,
    ...(assignees.length > 0 ? { assignees } : {}),
  })) as { number?: unknown; html_url?: unknown } | null;
  if (typeof data?.number !== "number" || typeof data.html_url !== "string")
    throw new GitHubError("invalid_response");
  return { number: data.number, url: data.html_url };
}

/** Where screenshots live: an orphan branch that is never merged (ADR 0022). */
export const ASSETS_BRANCH = "feedback-assets";
const ASSETS_README =
  "Screenshots attached to Feedback issues (src/lib/feedback/github.ts). Not code; never merged.\n";
const ASSETS_VERCEL = '{ "git": { "deploymentEnabled": false } }\n';
const ASSET_PATH = /^[0-9]{4}-[0-9]{2}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;

export type Screenshot = {
  token: string;
  repo: string;
  /** `<yyyy-mm>/<uuid>.<webp|jpg|png>`. */
  path: string;
  bytes: Uint8Array;
};

function sha(data: unknown, key: string): string {
  const value = (data as Record<string, unknown> | null)?.[key];
  const nested =
    typeof value === "object" && value !== null ? (value as { sha?: unknown }).sha : value;
  if (typeof nested !== "string") throw new GitHubError("invalid_response");
  return nested;
}

/**
 * Commits the screenshot to `feedback-assets` and returns a raw URL pinned to that commit, so the
 * image never changes under the issue. The first upload creates the branch from an empty history.
 */
export async function uploadScreenshot(
  { token, repo, path, bytes }: Screenshot,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<string> {
  checkRepo(repo);
  if (!ASSET_PATH.test(path)) throw new GitHubError("invalid");
  const content = Buffer.from(bytes).toString("base64");
  const raw = (commit: string) => `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;

  const put = async () =>
    raw(
      sha(
        await call(fetch, token, "PUT", `/repos/${repo}/contents/${path}`, {
          message: "Feedback screenshot",
          content,
          branch: ASSETS_BRANCH,
        }),
        "commit",
      ),
    );
  const branchExists = async () => {
    try {
      await call(fetch, token, "GET", `/repos/${repo}/git/ref/heads/${ASSETS_BRANCH}`);
      return true;
    } catch (error) {
      if (error instanceof GitHubError && error.code === "not_found") return false;
      throw error;
    }
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await put();
    } catch (error) {
      if (!(error instanceof GitHubError)) throw error;
      // Another upload moved the branch between our read and write: try once more.
      if (error.status === 409 && attempt === 0) continue;
      if ((error.code !== "not_found" && error.code !== "invalid") || (await branchExists()))
        throw error;
    }
    // No branch yet: create it with this screenshot as its first commit.
    const blob = sha(
      await call(fetch, token, "POST", `/repos/${repo}/git/blobs`, { content, encoding: "base64" }),
      "sha",
    );
    const tree = sha(
      await call(fetch, token, "POST", `/repos/${repo}/git/trees`, {
        tree: [
          { path: "README.md", mode: "100644", type: "blob", content: ASSETS_README },
          { path: "vercel.json", mode: "100644", type: "blob", content: ASSETS_VERCEL },
          { path, mode: "100644", type: "blob", sha: blob },
        ],
      }),
      "sha",
    );
    const commit = sha(
      await call(fetch, token, "POST", `/repos/${repo}/git/commits`, {
        message: "Feedback screenshot",
        tree,
        parents: [],
      }),
      "sha",
    );
    try {
      await call(fetch, token, "POST", `/repos/${repo}/git/refs`, {
        ref: `refs/heads/${ASSETS_BRANCH}`,
        sha: commit,
      });
      return raw(commit);
    } catch (error) {
      // Created by a concurrent first upload: add ours on top instead.
      if (error instanceof GitHubError && error.code === "invalid") return put();
      throw error;
    }
  }
  throw new GitHubError("unavailable");
}
