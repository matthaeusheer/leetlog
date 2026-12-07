/**
 * The import's site requests, made by the content script inside a site's own tab; the
 * background paces them and asks for each one. Read-only, nothing else:
 *
 * - leetcode.com (#512): `GET /api/submissions/` (first-party cookies, no bot check).
 * - neetcode.io (#513): the three read calls, with the tab's Firebase token, which never
 *   leaves the tab (`neetcode-token.ts`).
 */
import { isObject } from "../is-object";
import { SITE_ORIGINS } from "../sites";
import { type LeetcodePage, PAGE_SIZE } from "./leetcode-reader";
import type { NeetcodeAnswer, NeetcodeCall } from "./neetcode-reader";
import type { TokenKeeper } from "./neetcode-token";

/** Background → site content script. `import-ping`: is a content script here? */
export type TabFetch =
  | { type: "import-ping" }
  | { type: "import-page"; offset: number }
  | { type: "import-neetcode"; call: NeetcodeCall };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** NeetCode's problem ids are slugs. */
const PROBLEM_ID = /^[a-z0-9][a-z0-9-]{0,199}$/i;

function readCall(call: unknown): NeetcodeCall | null {
  if (!isObject(call)) return null;
  if (call.fn === "streak") return { fn: "streak" };
  if (call.fn === "day" && typeof call.date === "string" && DAY.test(call.date))
    return { fn: "day", date: call.date };
  if (
    call.fn === "problem" &&
    typeof call.problemId === "string" &&
    PROBLEM_ID.test(call.problemId)
  )
    return { fn: "problem", problemId: call.problemId };
  return null;
}

/** A `TabFetch` from this very Extension (`ownId`: `chrome.runtime.id`), or null. */
export function readTabFetch(
  message: unknown,
  sender: { id?: string },
  ownId: string,
): TabFetch | null {
  if (sender.id !== ownId || !isObject(message)) return null;
  if (message.type === "import-ping") return { type: "import-ping" };
  if (message.type === "import-neetcode") {
    const call = readCall(message.call);
    return call ? { type: "import-neetcode", call } : null;
  }
  const { offset } = message;
  return message.type === "import-page" &&
    typeof offset === "number" &&
    Number.isSafeInteger(offset) &&
    offset >= 0
    ? { type: "import-page", offset }
    : null;
}

export const submissionsUrl = (offset: number) =>
  `${SITE_ORIGINS.leetcode}/api/submissions/?offset=${offset}&limit=${PAGE_SIZE}&lastkey=`;

async function jsonOf(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** One page: its status and JSON body (null when not JSON). Rejects when offline. */
export async function fetchSubmissions(
  offset: number,
  fetcher: typeof fetch,
): Promise<LeetcodePage> {
  const response = await fetcher(submissionsUrl(offset), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  return { status: response.status, body: await jsonOf(response) };
}

/** Where a call goes and what it sends (research doc, "Signed-in check"). */
function neetcodeRequest(call: NeetcodeCall): { url: string; data: object } {
  const api = `${SITE_ORIGINS.neetcode}/api`;
  switch (call.fn) {
    case "streak":
      return { url: `${api}/callableFunctionHttp`, data: { functionId: "getUserStreakData" } };
    case "day":
      return {
        url: `${api}/callableFunctionHttp`,
        data: { functionId: "getUserDailyActivity", date: call.date },
      };
    case "problem":
      return {
        url: `${api}/getProblemMetadataFunctionHttp`,
        data: { problemId: call.problemId },
      };
  }
}

/**
 * One NeetCode read call with the tab's token: no token → 401 without asking; a 401 drops the
 * token sent, so the next call looks for a fresh one. Rejects when offline.
 */
export async function fetchNeetcode(
  call: NeetcodeCall,
  tokens: Pick<TokenKeeper, "get" | "refused">,
  fetcher: typeof fetch,
): Promise<NeetcodeAnswer> {
  const token = await tokens.get();
  if (!token) return { status: 401, body: null };
  const { url, data } = neetcodeRequest(call);
  const response = await fetcher(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ data }),
    cache: "no-store",
  });
  if (response.status === 401) tokens.refused(token);
  return { status: response.status, body: await jsonOf(response) };
}
