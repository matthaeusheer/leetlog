/**
 * Reads the sites' own submit calls and tells when one was judged (Accepted or not; never Run
 * code), with the code and the judge's results as a Submission (ADR 0021). Pure: the main-world
 * script (`main.ts`) feeds it the calls it sees.
 */
import type { ProblemSite } from "@/lib/extension/problem-facts";
import type { SubmissionInput, SubmissionStatus } from "@/lib/extension/submission-request";
import { isObject } from "../is-object";
import { SITE_ORIGINS } from "../sites";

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

/** A Submission before the Extension gives it its id. */
export type JudgedSubmission = Omit<SubmissionInput, "id">;

/** A judged submit on a problem page. `status: "accepted"` opens the Log panel. */
export type Judged = { site: ProblemSite; slug: string; submission: JudgedSubmission };

const LEETCODE_SUBMIT = /^\/problems\/([^/]+)\/submit\/?$/;
const LEETCODE_CHECK = /^\/submissions\/detail\/([^/]+)\/check\/?$/;
const NEETCODE_SUBMIT = /^\/api\/executeCodeFunctionHttp\/?$/;
/** Real submissions have numeric ids; Run code's are `runcode_…`. */
const SUBMISSION_ID = /^\d+$/;
/** The problem page the user is on: `/problems/<slug>/…` on both sites. */
const PROBLEM_PATH = /^\/problems\/([^/]+)/;
/** LeetCode's `status_runtime`: "4 ms" ("N/A" when it did not run). */
const RUNTIME = /^(\d+)\s*ms$/;

/** The judges' verdicts, in the words each site shows. */
const VERDICTS: Record<string, SubmissionStatus> = {
  Accepted: "accepted",
  "Wrong Answer": "wrong_answer",
  "Time Limit Exceeded": "time_limit_exceeded",
  "Memory Limit Exceeded": "memory_limit_exceeded",
  "Output Limit Exceeded": "output_limit_exceeded",
  "Runtime Error": "runtime_error",
  "Compile Error": "compile_error",
  // NeetCode (Judge0).
  "Compilation Error": "compile_error",
};

/** A verdict in the words either judge shows (NeetCode: Judge0's). */
export function verdict(words: string): SubmissionStatus {
  // NeetCode names the kind of runtime error: "Runtime Error (NZEC)".
  return VERDICTS[words] ?? (words.startsWith("Runtime Error") ? "runtime_error" : "other");
}

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);
const firstText = (...values: unknown[]) => values.map(text).find((v) => v !== null) ?? null;
const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
const percentile = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
/** LeetCode's memory in bytes, as KB; 0 means it never ran (a compile error): none. */
const kilobytes = (bytes: unknown) => {
  const valid = count(bytes);
  return valid ? Math.round(valid / 1024) : null;
};

/** Tests passed of total; passed is left out when it is more than the total. */
function tests(passed: unknown, total: unknown) {
  const all = count(total);
  const ok = count(passed);
  return { passed_tests: ok !== null && all !== null && ok > all ? null : ok, total_tests: all };
}

function pathOn(site: ProblemSite, url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.origin === SITE_ORIGINS[site] ? parsed.pathname : null;
  } catch {
    return null;
  }
}

const slugOfPage = (pathname: string) => PROBLEM_PATH.exec(pathname)?.[1] ?? null;

/** A JSON text parsed (anything else as is); null when it is not JSON. */
export function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** What the submit request sent: the code and its language. */
function sent(body: unknown, codeField: string): { code: string | null; language: string | null } {
  const request = isObject(body) ? body : {};
  return { code: text(request[codeField]), language: text(request.lang) };
}

type Submitted = { slug: string; code: string | null; language: string | null };

/**
 * One per page: remembers LeetCode's submissions (problem, code) and which it already reported.
 * `now` times a submit the judge did not.
 */
export function createDetector(site: ProblemSite, { now = Date.now }: { now?: () => number } = {}) {
  const submitted = new Map<string, Submitted>();
  const reported = new Set<string>();

  function leetcode(path: string, { requestBody, response, pathname }: Exchange): Judged | null {
    const submit = LEETCODE_SUBMIT.exec(path);
    if (submit) {
      const id = isObject(response) ? response.submission_id : undefined;
      if ((typeof id === "number" || typeof id === "string") && SUBMISSION_ID.test(String(id)))
        submitted.set(String(id), {
          slug: submit[1] as string,
          ...sent(parseJson(requestBody), "typed_code"),
        });
      return null;
    }
    const id = LEETCODE_CHECK.exec(path)?.[1];
    if (!id || !SUBMISSION_ID.test(id) || reported.has(id) || !isObject(response)) return null;
    const judged =
      response.state === "SUCCESS" &&
      typeof response.status_msg === "string" &&
      !String(response.task_name ?? "").includes("runcode");
    if (!judged) return null;
    const known = submitted.get(id);
    // LeetCode is a single-page app: without the submit call, the page's problem.
    const slug = known?.slug ?? slugOfPage(pathname);
    if (!slug) return null;
    reported.add(id);
    const finished = count(response.task_finish_time);
    const runtime =
      count(response.runtime) ??
      Number(RUNTIME.exec(String(response.status_runtime ?? ""))?.[1] ?? Number.NaN);
    return {
      site,
      slug,
      submission: {
        submitted_at: new Date(finished ?? now()).toISOString(),
        site,
        external_id: id,
        status: verdict(response.status_msg as string),
        language: known?.language ?? text(response.lang),
        code: known?.code ?? null,
        runtime_ms: count(runtime),
        memory_kb: kilobytes(response.memory),
        runtime_percentile: percentile(response.runtime_percentile),
        memory_percentile: percentile(response.memory_percentile),
        ...tests(response.total_correct, response.total_testcases),
        failed_input: text(response.last_testcase),
        actual_output: text(response.code_output),
        expected_output: text(response.expected_output),
        error_message: firstText(
          response.full_compile_error,
          response.compile_error,
          response.full_runtime_error,
          response.runtime_error,
        ),
      },
    };
  }

  function neetcode(path: string, { requestBody, response, pathname }: Exchange): Judged | null {
    if (!NEETCODE_SUBMIT.test(path) || !isObject(response) || !isObject(response.data)) return null;
    const answer = response.data;
    const status = answer.status;
    if (!isObject(status) || typeof status.description !== "string") return null;
    const request = parseJson(requestBody);
    const data = isObject(request) && isObject(request.data) ? request.data : null;
    const problemId = data?.problemId;
    const slug =
      typeof problemId === "string" && problemId.trim() ? problemId.trim() : slugOfPage(pathname);
    if (!slug) return null;
    // Judge0's time is in seconds, as text ("0.05").
    const seconds = typeof answer.time === "string" ? Number(answer.time) : Number.NaN;
    return {
      site,
      slug,
      submission: {
        submitted_at: new Date(now()).toISOString(),
        site,
        external_id: null,
        status: verdict(status.description),
        ...sent(data, "rawCode"),
        runtime_ms: count(Math.round(seconds * 1000)),
        memory_kb: count(answer.memory),
        runtime_percentile: null,
        memory_percentile: null,
        ...tests(answer.correct_test_case_count, answer.test_case_count),
        failed_input: null,
        actual_output: null,
        expected_output: null,
        error_message: firstText(answer.compile_output, answer.stderr),
      },
    };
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
    /** The judged submit this call finished, if it did. Never throws. */
    observe(exchange: Exchange): Judged | null {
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
