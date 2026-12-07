/**
 * The import's one LeetCode request (#512), made by the content script inside a leetcode.com tab
 * (first-party cookies, no bot check): `GET /api/submissions/`, read-only. The background paces
 * it and asks for each page.
 */
import { isObject } from "../is-object";
import { SITE_ORIGINS } from "../sites";
import { type LeetcodePage, PAGE_SIZE } from "./leetcode-reader";

/** Background → leetcode.com content script. `import-ping`: is a content script here? */
export type TabFetch = { type: "import-ping" } | { type: "import-page"; offset: number };

/** A `TabFetch` from this very Extension (`ownId`: `chrome.runtime.id`), or null. */
export function readTabFetch(
  message: unknown,
  sender: { id?: string },
  ownId: string,
): TabFetch | null {
  if (sender.id !== ownId || !isObject(message)) return null;
  if (message.type === "import-ping") return { type: "import-ping" };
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
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {}
  return { status: response.status, body };
}
