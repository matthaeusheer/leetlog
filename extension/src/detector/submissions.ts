/**
 * Reads the sites' own submit answers and tells when one was an Accepted submission (not Run
 * code). Pure: the main-world script (`main.ts`) feeds it the calls it sees.
 */
import type { ProblemSite } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";

/** One call the page made, as the main-world script saw it. */
export type Exchange = {
  /** Absolute URL. */
  url: string;
  /** The request's body: a string (JSON) or anything else the page sent. */
  requestBody: unknown;
  /** The answer, parsed from JSON (anything else when it was not JSON). */
  response: unknown;
  /** The page's `location.pathname` when the answer came. */
  pathname: string;
};

export type Accepted = { site: ProblemSite; slug: string };

const ORIGINS: Record<ProblemSite, string> = {
  leetcode: "https://leetcode.com",
  neetcode: "https://neetcode.io",
};

const LEETCODE_SUBMIT = /^\/problems\/([^/]+)\/submit\/?$/;
const LEETCODE_CHECK = /^\/submissions\/detail\/([^/]+)\/check\/?$/;
const NEETCODE_SUBMIT = /^\/api\/executeCodeFunctionHttp\/?$/;
/** Real submissions have numeric ids; Run code's are `runcode_…`. */
const SUBMISSION_ID = /^\d+$/;
/** The problem page the user is on: `/problems/<slug>/…` on both sites. */
const PROBLEM_PATH = /^\/problems\/([^/]+)/;

function pathOn(site: ProblemSite, url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.origin === ORIGINS[site] ? parsed.pathname : null;
  } catch {
    return null;
  }
}

const slugOfPage = (pathname: string) => PROBLEM_PATH.exec(pathname)?.[1] ?? null;

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** One per page: remembers LeetCode's submission ids and which it already reported. */
export function createDetector(site: ProblemSite) {
  const slugOfSubmission = new Map<string, string>();
  const reported = new Set<string>();

  function leetcode(path: string, { response, pathname }: Exchange): Accepted | null {
    const submit = LEETCODE_SUBMIT.exec(path);
    if (submit) {
      const id = isObject(response) ? response.submission_id : undefined;
      if ((typeof id === "number" || typeof id === "string") && SUBMISSION_ID.test(String(id)))
        slugOfSubmission.set(String(id), submit[1]);
      return null;
    }
    const id = LEETCODE_CHECK.exec(path)?.[1];
    if (!id || !SUBMISSION_ID.test(id) || reported.has(id) || !isObject(response)) return null;
    const accepted =
      response.state === "SUCCESS" &&
      response.status_msg === "Accepted" &&
      !String(response.task_name ?? "").includes("runcode");
    if (!accepted) return null;
    // LeetCode is a single-page app: without the submit call, the page's problem.
    const slug = slugOfSubmission.get(id) ?? slugOfPage(pathname);
    if (!slug) return null;
    reported.add(id);
    return { site, slug };
  }

  function neetcode(path: string, { requestBody, response, pathname }: Exchange): Accepted | null {
    if (!NEETCODE_SUBMIT.test(path) || !isObject(response) || !isObject(response.data)) return null;
    const status = response.data.status;
    if (!isObject(status) || status.description !== "Accepted") return null;
    const request = parseJson(requestBody);
    const problemId =
      isObject(request) && isObject(request.data) ? request.data.problemId : undefined;
    const slug =
      typeof problemId === "string" && problemId.trim() ? problemId.trim() : slugOfPage(pathname);
    return slug ? { site, slug } : null;
  }

  return {
    /** Whether a call to this URL is one the detector reads (only those are cloned). */
    wants(url: string): boolean {
      const path = pathOn(site, url);
      if (path === null) return false;
      return site === "leetcode"
        ? LEETCODE_SUBMIT.test(path) || LEETCODE_CHECK.test(path)
        : NEETCODE_SUBMIT.test(path);
    },
    /** The Accepted submission this call finished, if it did. Never throws. */
    observe(exchange: Exchange): Accepted | null {
      try {
        const path = pathOn(site, exchange.url);
        if (path === null) return null;
        return site === "leetcode" ? leetcode(path, exchange) : neetcode(path, exchange);
      } catch {
        return null;
      }
    },
  };
}

export type Detector = ReturnType<typeof createDetector>;
