/**
 * Reads the user's LeetCode history (#512): REST `GET /api/submissions/?offset&limit=20`, newest
 * first, as an Import history (`src/lib/import/history.ts`). Pure: the page fetch (done in a
 * leetcode.com tab), the waits and the ids are handed in. Pacing and limits:
 * docs/research/leetcode-neetcode-apis.md.
 */

import { readProblemFacts } from "@/lib/extension/attempt-request";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import {
  readSubmission,
  type SubmissionInput,
  type SubmissionStatus,
} from "@/lib/extension/submission-request";
import type { SiteState } from "@/lib/import/bridge";
import {
  type ImportHistory,
  type ImportProblem,
  type ImportSubmission,
  MAX_IMPORT_PROBLEMS,
  MAX_IMPORT_SUBMISSIONS,
} from "@/lib/import/history";
import { isObject } from "../is-object";
import { leetcodeUrl } from "../problem-table/lookup";

export const PAGE_SIZE = 20;
/** Faster than one page per 2 s → 403 (research: 30/30 OK at 2 s). */
export const PAGE_GAP_MS = 2_000;
/** A 403 clears within about a minute. */
export const SLOW_DOWN_MS = 60_000;
/** Waits on 403 before giving up as `slowed`. */
export const SLOW_DOWN_TRIES = 3;

/** LeetCode's answer to one page: HTTP status and the JSON body (anything else: not JSON). */
export type LeetcodePage = { status: number; body: unknown };

/** What was read so far: `offset` is the next page to ask (where a new start resumes). */
export type LeetcodeRead = { state: SiteState; offset: number; history: ImportHistory };

export type LeetcodeReaderDeps = {
  /** One page; rejects when LeetCode can't be reached. */
  fetchPage(offset: number): Promise<LeetcodePage>;
  sleep(ms: number): Promise<void>;
  /** A new uuid for a Submission. */
  newId(): string;
  /** The problem table's facts for a LeetCode slug. */
  facts(slug: string): ProblemFacts | null;
  /** Ids an earlier read gave LeetCode submissions (by LeetCode id): kept, so a re-read matches. */
  knownIds?: ReadonlyMap<string, string>;
  /** After every page, and when the read stops. */
  onPage?(read: LeetcodeRead): void;
};

/** LeetCode's status codes (research doc, "Status codes"). */
const STATUSES: Record<number, SubmissionStatus> = {
  10: "accepted",
  11: "wrong_answer",
  12: "memory_limit_exceeded",
  13: "output_limit_exceeded",
  14: "time_limit_exceeded",
  15: "runtime_error",
  20: "compile_error",
};

/** "49 ms" → 49; "N/A" → null. */
function milliseconds(value: unknown): number | null {
  const match = typeof value === "string" ? /^(\d+(?:\.\d+)?)\s*(ms|s)$/.exec(value.trim()) : null;
  if (!match) return null;
  return Math.round(Number(match[1]) * (match[2] === "s" ? 1000 : 1));
}

/** "18.9 MB" → KB (1024, as the detector counts bytes); "N/A" → null. */
function kilobytes(value: unknown): number | null {
  const match =
    typeof value === "string" ? /^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i.exec(value.trim()) : null;
  if (!match) return null;
  const unit = (match[2] as string).toUpperCase();
  return Math.round(Number(match[1]) * (unit === "KB" ? 1 : unit === "MB" ? 1024 : 1024 * 1024));
}

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

const problemKey = (slug: string) => `leetcode:${slug}`;

/** One row as a Submission and its problem; null when LeetLog could not read it. */
function readRow(
  row: unknown,
  deps: Pick<LeetcodeReaderDeps, "newId" | "facts" | "knownIds">,
): { submission: ImportSubmission; problem: ImportProblem } | null {
  if (!isObject(row)) return null;
  const slug = text(row.title_slug);
  const id = typeof row.id === "number" || typeof row.id === "string" ? String(row.id) : null;
  // Unix seconds, a number or digits (never "" or null: those would read as 1970).
  const seconds =
    typeof row.timestamp === "number" || /^\d+$/.test(String(row.timestamp))
      ? Number(row.timestamp)
      : Number.NaN;
  if (!slug || !id || !Number.isFinite(seconds) || seconds <= 0) return null;
  try {
    const facts = readProblemFacts(
      deps.facts(slug) ?? {
        site: "leetcode",
        slug,
        name: text(row.title) ?? slug,
        number: null,
        difficulty: null,
        topic: null,
        url: leetcodeUrl(slug),
      },
    );
    const input: SubmissionInput = readSubmission(
      {
        id: deps.knownIds?.get(id) ?? deps.newId(),
        submitted_at: new Date(seconds * 1000).toISOString(),
        site: "leetcode",
        external_id: id,
        status: STATUSES[Number(row.status)] ?? "other",
        language: text(row.lang),
        code: typeof row.code === "string" ? row.code : null,
        runtime_ms: milliseconds(row.runtime),
        memory_kb: kilobytes(row.memory),
      },
      "row",
    );
    const key = problemKey(slug);
    return {
      submission: { ...input, external_id: id, problem: key },
      problem: { key, facts },
    };
  } catch {
    return null;
  }
}

function pageRows(body: unknown): { rows: unknown[]; hasNext: boolean } | null {
  if (!isObject(body) || !Array.isArray(body.submissions_dump)) return null;
  return { rows: body.submissions_dump, hasNext: body.has_next === true };
}

/**
 * Reads from `from.offset` (else the start) until LeetCode has no more: one page at a time,
 * 2 s apart; 403 → `waiting`, 60 s, ask again, three times, then `slowed`; 401 → `signed_out`;
 * anything else → `failed`. What was read is kept in every outcome.
 */
export async function readLeetcode(
  deps: LeetcodeReaderDeps,
  from?: LeetcodeRead,
): Promise<LeetcodeRead> {
  const problems = new Map((from?.history.problems ?? []).map((p) => [p.key, p]));
  const submissions = new Map(
    (from?.history.submissions ?? []).map((s) => [s.external_id, s] as const),
  );
  let offset = from?.offset ?? 0;
  const snapshot = (state: SiteState): LeetcodeRead => ({
    state,
    offset,
    history: { problems: [...problems.values()], submissions: [...submissions.values()] },
  });
  const stop = (state: SiteState) => {
    const read = snapshot(state);
    deps.onPage?.(read);
    return read;
  };

  let waits = 0;
  let pause = 0;
  while (true) {
    if (pause) await deps.sleep(pause);
    pause = PAGE_GAP_MS;
    let answer: LeetcodePage;
    try {
      answer = await deps.fetchPage(offset);
    } catch {
      return stop("failed");
    }
    if (answer.status === 401) return stop("signed_out");
    if (answer.status === 403) {
      if (waits >= SLOW_DOWN_TRIES) return stop("slowed");
      waits++;
      pause = SLOW_DOWN_MS;
      // The page shows the wait, not a silent hang.
      deps.onPage?.(snapshot("waiting"));
      continue;
    }
    const page = answer.status === 200 ? pageRows(answer.body) : null;
    if (!page) return stop("failed");
    waits = 0;
    for (const raw of page.rows) {
      const read = readRow(raw, deps);
      if (!read || submissions.has(read.submission.external_id)) continue;
      if (!problems.has(read.problem.key)) {
        if (problems.size >= MAX_IMPORT_PROBLEMS) continue;
        problems.set(read.problem.key, read.problem);
      }
      submissions.set(read.submission.external_id, read.submission);
    }
    offset += PAGE_SIZE;
    const more = page.hasNext && page.rows.length > 0 && submissions.size < MAX_IMPORT_SUBMISSIONS;
    if (!more) return stop("done");
    deps.onPage?.(snapshot("reading"));
  }
}
