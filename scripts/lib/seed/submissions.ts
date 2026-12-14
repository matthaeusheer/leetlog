/**
 * Submissions for the most recent Attempts on problems with hand-written code
 * in the catalog (./submit-catalog.ts): one to four judged submits per
 * Attempt, in time order within its day, some failing first. Pure and seeded
 * like the log itself; times are seconds after midnight of the Attempt's day.
 */

import type { LoggedSolveStatus } from "../../../src/lib/enums";
import type { GeneratedAttempt } from "./generate";
import { createRng, hashSeed, type Rng } from "./rng";
import { type CatalogEntry, type FailedSubmit, SUBMIT_CATALOG } from "./submit-catalog";

export type SubmissionStatus = "accepted" | FailedSubmit["status"];

export type GeneratedSubmission = {
  problem: string;
  /** The Attempt's day, in days ago. */
  ago: number;
  /** Seconds after midnight. */
  at: number;
  externalId: string;
  status: SubmissionStatus;
  language: string;
  code: string;
  runtimeMs: number | null;
  memoryKb: number | null;
  runtimePercentile: number | null;
  memoryPercentile: number | null;
  passedTests: number;
  totalTests: number;
  failedInput: string | null;
  actualOutput: string | null;
  expectedOutput: string | null;
  errorMessage: string | null;
};

const LANGUAGE = "python3";
const MAX_PER_ATTEMPT = 4;
/** 23:50, in seconds after midnight. */
const LAST_SUBMIT = 23 * 3600 + 50 * 60;

/** One judged submit, before it is placed in time. */
type Outcome = Omit<GeneratedSubmission, "problem" | "ago" | "at" | "externalId" | "language">;

/** How many failed submits come before the last one, by the Attempt's outcome. */
const FAILURES: Record<LoggedSolveStatus, Record<"0" | "1" | "2" | "3", number>> = {
  Yes: { "0": 65, "1": 30, "2": 5, "3": 0 },
  "With hints": { "0": 25, "1": 45, "2": 25, "3": 5 },
  "With solutions": { "0": 10, "1": 45, "2": 35, "3": 10 },
  No: { "0": 0, "1": 45, "2": 40, "3": 15 },
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** `count` items of `items`, kept in their order. */
function subset<T>(rng: Rng, items: T[], count: number): T[] {
  return rng.sample(0, items.length - 1, count).map((index) => items[index] as T);
}

/** "Beats N%": the faster within the range, the higher. */
function percentile(rng: Rng, value: number, [low, high]: [number, number], top: number) {
  if (value === 0) return 100;
  const share = high === low ? 0.5 : (value - low) / (high - low);
  return round2(clamp(top - share * (top - 20) + (rng.next() - 0.5) * 8, 3, 99.9));
}

/** An Accepted submit, at most `slowest` ms (a resubmit chases a better runtime). */
function accepted(rng: Rng, entry: CatalogEntry, slowest = entry.runtimeMs[1]): Outcome {
  const runtimeMs = rng.int(entry.runtimeMs[0], slowest);
  const memoryKb = rng.int(...entry.memoryKb);
  return {
    status: "accepted" as const,
    code: entry.code,
    runtimeMs,
    memoryKb,
    runtimePercentile: percentile(rng, runtimeMs, entry.runtimeMs, 97),
    memoryPercentile: percentile(rng, memoryKb, entry.memoryKb, 92),
    passedTests: entry.totalTests,
    totalTests: entry.totalTests,
    failedInput: null,
    actualOutput: null,
    expectedOutput: null,
    errorMessage: null,
  };
}

function failed(failure: FailedSubmit, entry: CatalogEntry): Outcome {
  return {
    status: failure.status,
    code: failure.code,
    runtimeMs: null,
    memoryKb: null,
    runtimePercentile: null,
    memoryPercentile: null,
    passedTests: failure.passed,
    totalTests: entry.totalTests,
    failedInput: failure.input,
    actualOutput: failure.status === "wrong_answer" ? failure.actual : null,
    expectedOutput: failure.status === "wrong_answer" ? failure.expected : null,
    errorMessage: failure.status === "runtime_error" ? failure.error : null,
  };
}

/**
 * Submissions for up to `count` Attempts, the most recent first, whose Problem
 * is in the catalog. An Attempt with outcome "No" ends on a failed submit; one
 * whose problem has no believable failure to show is skipped.
 */
export function generateSubmissions(
  attempts: GeneratedAttempt[],
  seed: string,
  count: number,
): GeneratedSubmission[] {
  const rng = createRng(hashSeed(`${seed}:submissions`));
  const byName = new Map(SUBMIT_CATALOG.map((s) => [s.problem, s]));
  const chosen = [...attempts]
    .sort((a, b) => a.ago - b.ago || a.problem.localeCompare(b.problem))
    .filter((a) => {
      const entry = byName.get(a.problem);
      return entry && (a.solved !== "No" || entry.failures.length > 0);
    })
    .slice(0, count)
    // Within a day, in the order the generated log lists them.
    .sort((a, b) => b.ago - a.ago || a.problem.localeCompare(b.problem));

  const out: GeneratedSubmission[] = [];
  // Each day's session starts at a believable time; its Attempts follow one another.
  const clock = new Map<number, number>();
  for (const attempt of chosen) {
    const entry = byName.get(attempt.problem) as CatalogEntry; // the filter above kept only these
    const wanted = Number(rng.weighted(FAILURES[attempt.solved]));
    const failures = subset(
      rng,
      entry.failures,
      Math.min(wanted, entry.failures.length, MAX_PER_ATTEMPT - 1),
    );
    const outcomes: Outcome[] = failures.map((f) => failed(f, entry));
    if (attempt.solved !== "No") {
      const solve = accepted(rng, entry);
      outcomes.push(solve);
      // Now and then a solve is resubmitted, unchanged, to chase a better runtime.
      if (outcomes.length < 3 && rng.chance(0.15)) {
        outcomes.push(accepted(rng, entry, solve.runtimeMs ?? undefined));
      }
    } else if (outcomes.length === 0) {
      outcomes.push(failed(entry.failures[0] as FailedSubmit, entry));
    }

    const span = attempt.minutes * 60;
    // Every submit stays on the Attempt's day, however long the session ran.
    const start = Math.min(
      clock.get(attempt.ago) ?? rng.int(7 * 3600, 21 * 3600),
      LAST_SUBMIT - span - 10 * 60,
    );
    // The first submit comes once most of the thinking is done; fixes follow quickly.
    const first = Math.round(span * (outcomes.length === 1 ? 0.92 : 0.55 + rng.next() * 0.15));
    const step = outcomes.length > 1 ? (span - first) / (outcomes.length - 1) : 0;
    let previous = 0;
    outcomes.forEach((outcome, index) => {
      const planned = start + first + Math.round(step * index) + (index ? rng.int(-20, 20) : 0);
      const at = Math.min(LAST_SUBMIT, Math.max(previous + 30, planned));
      previous = at;
      out.push({
        problem: attempt.problem,
        ago: attempt.ago,
        at,
        // LeetCode's ids grow by about a million a day.
        externalId: String(1_850_000_000 - attempt.ago * 1_000_000 + at * 11 + rng.int(0, 9)),
        language: LANGUAGE,
        ...outcome,
      });
    });
    clock.set(attempt.ago, start + span + rng.int(4, 20) * 60);
  }
  return out;
}
