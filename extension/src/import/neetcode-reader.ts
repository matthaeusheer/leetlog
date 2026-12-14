/**
 * Reads the user's NeetCode history (#513) as an Import history (`src/lib/import/history.ts`):
 * active UTC days (`getUserStreakData`) → each day's problems (`getUserDailyActivity`) → each
 * problem's `submissionHistory` (`getProblemMetadataFunctionHttp`), the source of Submissions,
 * with code. Read calls only. Pure: the calls (made in a neetcode.io tab, which holds the
 * token), the waits and the ids are handed in. docs/research/leetcode-neetcode-apis.md.
 */

import { DIFFICULTIES, type Difficulty } from "@/lib/enums";
import { readProblemFacts } from "@/lib/extension/attempt-request";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { readSubmission } from "@/lib/extension/submission-request";
import type { SiteState } from "@/lib/import/bridge";
import {
  type ImportHistory,
  type ImportProblem,
  type ImportSubmission,
  MAX_IMPORT_PROBLEMS,
  MAX_IMPORT_SUBMISSIONS,
} from "@/lib/import/history";
import { verdict } from "../detector/submissions";
import { isObject } from "../is-object";
import { neetcodeUrl } from "../problem-table/lookup";
import { SLOW_DOWN_MS, SLOW_DOWN_TRIES } from "./leetcode-reader";

/** Research: no limit hit at 0 s; pace 250–500 ms. 429, 403, 5xx: back off as on LeetCode. */
export const NEETCODE_GAP_MS = 300;
/** A UTC day, as NeetCode names active days. */
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** NeetCode's problem ids are slugs: anything else is never asked for. */
export const PROBLEM_ID = /^[a-z0-9][a-z0-9-]{0,199}$/i;
/** After a 401 the tab looks for a fresh token: ask once more after this. */
export const SIGN_IN_WAIT_MS = 3_000;

/** One of the three read calls the tab makes for the import. */
export type NeetcodeCall =
  | { fn: "streak" }
  | { fn: "day"; date: string }
  | { fn: "problem"; problemId: string };

/** NeetCode's answer: HTTP status and the JSON body (null when not JSON). */
export type NeetcodeAnswer = { status: number; body: unknown };

/** A problem a day named: its id (NeetCode's slug), name and difficulty there. */
type ProblemRef = { id: string; name: string | null; difficulty: Difficulty | null };

/** Where a read is: `days` still to read (null: streak not read yet), problems found, read. */
export type NeetcodeCursor = { days: string[] | null; problems: ProblemRef[]; done: number };

export type NeetcodeRead = { state: SiteState; cursor: NeetcodeCursor; history: ImportHistory };

export type NeetcodeReaderDeps = {
  /** One call; rejects when NeetCode (or its tab) can't be reached. */
  call(call: NeetcodeCall): Promise<NeetcodeAnswer>;
  sleep(ms: number): Promise<void>;
  newId(): string;
  /** The problem table's facts for a NeetCode slug. */
  facts(slug: string): ProblemFacts | null;
  /** Ids an earlier read gave these submissions (by external id): kept, so a re-read matches. */
  knownIds?: ReadonlyMap<string, string>;
  /** After every answered call, and when the read stops. */
  onStep?(read: NeetcodeRead): void;
};

/** Trimmed text; null when empty or not text. */
const trimmed = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/** The answer's payload: Firebase callables wrap it in `result`, NeetCode's own in `data`. */
function payload(body: unknown): Record<string, unknown> | null {
  if (!isObject(body)) return null;
  for (const inner of [body.data, body.result]) if (isObject(inner)) return inner;
  return body;
}

/** Active UTC days, newest first; null when the answer is not a streak. */
function activeDays(body: unknown): string[] | null {
  const activity = payload(body)?.activityByDate;
  if (!isObject(activity)) return null;
  return Object.entries(activity)
    .filter(([day, value]) => DAY.test(day) && !(isObject(value) && value.count === 0))
    .map(([day]) => day)
    .sort()
    .reverse();
}

function dayProblems(body: unknown): ProblemRef[] | null {
  const rows = payload(body)?.submissions;
  if (!Array.isArray(rows)) return null;
  return rows.flatMap((row) => {
    const id = isObject(row) ? trimmed(row.problemId) : null;
    if (!isObject(row) || !id || !PROBLEM_ID.test(id)) return [];
    const difficulty = DIFFICULTIES.find((d) => d === trimmed(row.difficulty)) ?? null;
    return [{ id, name: trimmed(row.problemName), difficulty }];
  });
}

/** Numbers below this are Unix seconds, not ms (ms reached it in 1970, seconds in 33658). */
const SECONDS_BELOW = 1e12;

/** An ISO text, Unix ms or s, or a Firestore timestamp → ISO; null otherwise. */
function isoTime(value: unknown): string | null {
  let ms = Number.NaN;
  if (typeof value === "number") ms = value < SECONDS_BELOW ? value * 1000 : value;
  else if (typeof value === "string" && value.trim()) ms = Date.parse(value);
  else if (isObject(value)) {
    const seconds = value.seconds ?? value._seconds;
    if (typeof seconds === "number") ms = seconds * 1000;
  }
  return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null;
}

/** A number, or digits as text ("0.05"). */
function numeric(value: unknown): number | null {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 ? number : null;
}

const first = (entry: Record<string, unknown>, ...names: string[]) =>
  names.map((name) => entry[name]).find((value) => value !== undefined && value !== null);

function factsFor(ref: ProblemRef, deps: Pick<NeetcodeReaderDeps, "facts">): ProblemFacts {
  return readProblemFacts(
    deps.facts(ref.id) ?? {
      site: "neetcode",
      slug: ref.id,
      name: ref.name ?? ref.id,
      number: null,
      difficulty: ref.difficulty,
      topic: null,
      url: neetcodeUrl(ref.id),
    },
  );
}

/** One `submissionHistory` entry as a Submission; null when LeetLog could not read it. */
function readEntry(
  entry: unknown,
  problemId: string,
  key: string,
  deps: Pick<NeetcodeReaderDeps, "newId" | "knownIds">,
): ImportSubmission | null {
  if (!isObject(entry)) return null;
  const at = isoTime(first(entry, "date", "timestamp"));
  if (!at) return null;
  const externalId = `${problemId}:${at}`;
  const seconds = numeric(first(entry, "time", "runtime"));
  const kilobytes = numeric(entry.memory);
  try {
    const input = readSubmission(
      {
        id: deps.knownIds?.get(externalId) ?? deps.newId(),
        submitted_at: at,
        site: "neetcode",
        external_id: externalId,
        status: verdict(trimmed(first(entry, "statusDescription", "status")) ?? ""),
        language: trimmed(first(entry, "language", "lang")),
        code: typeof entry.code === "string" ? entry.code : null,
        runtime_ms: seconds === null ? null : Math.round(seconds * 1000),
        memory_kb: kilobytes === null ? null : Math.round(kilobytes),
      },
      "entry",
    );
    return { ...input, external_id: externalId, problem: key };
  } catch {
    return null;
  }
}

/**
 * Reads from `from` (else the start) until every problem's history is in: one call at a time,
 * 300 ms apart. 429/403/5xx → wait 60 s and ask again, three times, then `slowed`; 401 → ask
 * once more after 3 s (the tab looks for a fresh token), then `signed_out`; a problem NeetCode
 * can't give (4xx, no history) is skipped; anything else →
 * `failed`. What was read is kept in every outcome.
 */
export async function readNeetcode(
  deps: NeetcodeReaderDeps,
  from?: NeetcodeRead,
): Promise<NeetcodeRead> {
  const problems = new Map((from?.history.problems ?? []).map((p) => [p.key, p] as const));
  const submissions = new Map(
    (from?.history.submissions ?? []).map((s) => [s.external_id, s] as const),
  );
  const cursor: NeetcodeCursor = {
    days: from?.cursor.days ? [...from.cursor.days] : null,
    problems: [...(from?.cursor.problems ?? [])],
    done: from?.cursor.done ?? 0,
  };
  const snapshot = (state: SiteState): NeetcodeRead => ({
    state,
    cursor: {
      days: cursor.days && [...cursor.days],
      problems: [...cursor.problems],
      done: cursor.done,
    },
    history: { problems: [...problems.values()], submissions: [...submissions.values()] },
  });
  const stop = (state: SiteState) => {
    const read = snapshot(state);
    deps.onStep?.(read);
    return read;
  };

  let pause = 0;
  /** One call, paced; retried on 401 once and on 429/403/5xx. The answer, or how the read stops. */
  async function ask(call: NeetcodeCall): Promise<NeetcodeAnswer | { stop: SiteState }> {
    let waits = 0;
    let unauthorized = 0;
    while (true) {
      if (pause) await deps.sleep(pause);
      pause = NEETCODE_GAP_MS;
      let answer: NeetcodeAnswer;
      try {
        answer = await deps.call(call);
      } catch {
        return { stop: "failed" };
      }
      if (answer.status === 401) {
        if (++unauthorized > 1) return { stop: "signed_out" };
        pause = SIGN_IN_WAIT_MS;
        continue;
      }
      if (answer.status === 429 || answer.status === 403 || answer.status >= 500) {
        if (waits >= SLOW_DOWN_TRIES) return { stop: "slowed" };
        waits++;
        pause = SLOW_DOWN_MS;
        // The page shows the wait, not a silent hang.
        deps.onStep?.(snapshot("waiting"));
        continue;
      }
      return answer;
    }
  }

  if (!cursor.days) {
    const answer = await ask({ fn: "streak" });
    if ("stop" in answer) return stop(answer.stop);
    const days = answer.status === 200 ? activeDays(answer.body) : null;
    if (!days) return stop("failed");
    cursor.days = days;
    deps.onStep?.(snapshot("reading"));
  }
  const found = new Set(cursor.problems.map((p) => p.id));
  // Past the problem limit, more days would only name problems that are dropped.
  while (cursor.days.length > 0 && found.size < MAX_IMPORT_PROBLEMS) {
    const date = cursor.days[0] as string;
    const answer = await ask({ fn: "day", date });
    if ("stop" in answer) return stop(answer.stop);
    const refs = answer.status === 200 ? dayProblems(answer.body) : null;
    if (!refs) return stop("failed");
    for (const ref of refs) {
      if (found.has(ref.id) || found.size >= MAX_IMPORT_PROBLEMS) continue;
      found.add(ref.id);
      cursor.problems.push(ref);
    }
    cursor.days.shift();
    deps.onStep?.(snapshot("reading"));
  }
  while (cursor.done < cursor.problems.length && submissions.size < MAX_IMPORT_SUBMISSIONS) {
    const ref = cursor.problems[cursor.done] as ProblemRef;
    const answer = await ask({ fn: "problem", problemId: ref.id });
    if ("stop" in answer) return stop(answer.stop);
    // A problem NeetCode can't give (gone, premium: 4xx or no history) is skipped, so it never
    // blocks the rest.
    const entries = answer.status === 200 ? payload(answer.body)?.submissionHistory : null;
    const key = `neetcode:${ref.id}`;
    let problem: ImportProblem | null = null;
    try {
      problem = { key, facts: factsFor(ref, deps) };
    } catch {}
    for (const raw of problem && Array.isArray(entries) ? entries : []) {
      const submission = readEntry(raw, ref.id, key, deps);
      if (!submission || submissions.has(submission.external_id)) continue;
      if (submissions.size >= MAX_IMPORT_SUBMISSIONS) break;
      submissions.set(submission.external_id, submission);
      if (problem && !problems.has(key)) problems.set(key, problem);
    }
    cursor.done++;
    if (cursor.done < cursor.problems.length) deps.onStep?.(snapshot("reading"));
  }
  return stop("done");
}
