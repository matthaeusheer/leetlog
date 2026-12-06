import { createSign } from "node:crypto";
import { GitHubError } from "./github";

/**
 * Feedback files issues as a GitHub App (ADR 0022), so they show as `<app>[bot]` and the App can
 * touch only what it was installed on. The server signs a short JWT with the App's private key,
 * finds the App's installation on the repo, and trades the JWT for an installation token (one
 * hour), cached until shortly before it expires. `fetch` and the clock are injected for tests.
 */

export type GitHubApp = {
  appId: string;
  /** PEM. Escaped newlines (`\n`, as some env stores keep them) are restored. */
  privateKey: string;
  /** `owner/name`. */
  repo: string;
};

const API = "https://api.github.com";
/** Renew the installation token this long before GitHub says it expires. */
const RENEW_BEFORE_MS = 5 * 60_000;

const base64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

/** The App's JWT: valid 9 minutes, issued a minute back against clock drift (GitHub's advice). */
export function appJwt(appId: string, privateKey: string, now: number = Date.now()): string {
  const seconds = Math.floor(now / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ iat: seconds - 60, exp: seconds + 540, iss: appId }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  const signature = signer.sign(privateKey.replace(/\\n/g, "\n"));
  return `${header}.${payload}.${base64url(signature)}`;
}

async function github(
  fetch: typeof globalThis.fetch,
  jwt: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new GitHubError("unavailable");
  }
  if (!response.ok)
    throw new GitHubError(
      response.status === 401
        ? "unauthorized"
        : response.status === 404
          ? "not_found"
          : response.status === 403
            ? "forbidden"
            : "unavailable",
      response.status,
    );
  const data = await response.json().catch(() => null);
  if (typeof data !== "object" || data === null) throw new GitHubError("invalid_response");
  return data as Record<string, unknown>;
}

type Cached = { token: string; renewAt: number };
const cache = new Map<string, Cached>();

/** Forget cached tokens (tests). */
export function clearInstallationTokens() {
  cache.clear();
}

/**
 * A token for the App's installation on `repo`, limited to that repo with Issues and Contents
 * write. Reused until five minutes before it expires.
 */
export async function installationToken(
  { appId, privateKey, repo }: GitHubApp,
  fetch: typeof globalThis.fetch = globalThis.fetch,
  now: () => number = Date.now,
): Promise<string> {
  const key = `${appId}:${repo}`;
  const cached = cache.get(key);
  if (cached && cached.renewAt > now()) return cached.token;

  const jwt = appJwt(appId, privateKey, now());
  const installation = await github(fetch, jwt, "GET", `/repos/${repo}/installation`);
  if (typeof installation.id !== "number") throw new GitHubError("invalid_response");
  const name = repo.split("/")[1];
  const access = await github(
    fetch,
    jwt,
    "POST",
    `/app/installations/${installation.id}/access_tokens`,
    { repositories: [name], permissions: { issues: "write", contents: "write" } },
  );
  if (typeof access.token !== "string" || typeof access.expires_at !== "string")
    throw new GitHubError("invalid_response");
  const expires = Date.parse(access.expires_at);
  cache.set(key, {
    token: access.token,
    renewAt: (Number.isNaN(expires) ? now() + 3_600_000 : expires) - RENEW_BEFORE_MS,
  });
  return access.token;
}
