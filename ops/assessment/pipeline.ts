// One tick of the Assessment worker for one environment (ADR 0023): sync the allowlist, claim
// the oldest request, run the model on the user's snapshot, check its report and write it back.
// The database and the model runner are injected, so this module has no I/O of its own.

import leetcodeProblems from "@/data/leetcode-problems.json";
import { parseReport, type Report } from "@/lib/assessment/report";
import { NEETCODE_150 } from "@/lib/knowledge/neetcode150";

/** What `assessment.snapshot(id)` returns. */
export type Snapshot = {
  /** The Interview goal the Assessment was requested under; null when the person set none. */
  goal: string | null;
  today: string;
  topics: { name: string; position: number }[];
  problems: {
    name: string;
    leetcode_number: number | null;
    topic: string | null;
    difficulty: string | null;
  }[];
  attempts: {
    problem: string;
    date: string;
    minutes: number | null;
    solved: string | null;
    reflection: string | null;
  }[];
  previous: { report: unknown; finished_at: string } | null;
};

/** The worker's functions in schema `assessment`. */
export type AssessmentDb = {
  syncUsers(emails: string[]): Promise<number>;
  claim(): Promise<{ id: string; user_id: string } | null>;
  snapshot(id: string): Promise<Snapshot>;
  complete(id: string, report: Report, model: string): Promise<void>;
  fail(id: string, error: string): Promise<void>;
};

/** A NeetCode 150 problem the user has not logged yet. */
export type Candidate = { number: number; name: string; topic: string; difficulty: string };

/** What the model reads on stdin. */
export type ModelInput = Snapshot & { candidates: Candidate[] };

/** Runs the model once; `output` is its structured output, unchecked. */
export type ModelRunner = (input: ModelInput) => Promise<{ output: unknown; model: string }>;

/** A model run that went wrong in a way the user may be told about. */
export class ModelRunError extends Error {}

export type TickOutcome = {
  /** How many Assessment users there are after the sync; null when the sync was skipped. */
  synced: number | null;
  assessment:
    | null
    | { id: string; status: "done" }
    | { id: string; status: "failed"; error: string };
};

/** How long the model may take (the unit's TimeoutStartSec allows for it per environment). */
export const MODEL_TIMEOUT_MINUTES = 10;

export const FAILURES = {
  invalid: "The analyser's answer was not a valid Assessment.",
  unknownProblems: "The analyser proposed fewer than 3 real LeetCode problems.",
  timeout: `The analyser did not answer within ${MODEL_TIMEOUT_MINUTES} minutes.`,
  failed: "The analyser failed.",
} as const;

const DIFFICULTY = { E: "Easy", M: "Medium", H: "Hard" } as const;
const CATALOG = new Map(
  (leetcodeProblems as { n: number; t: string; d: "E" | "M" | "H" }[]).map((p) => [
    p.n,
    { name: p.t, difficulty: DIFFICULTY[p.d] },
  ]),
);

/** NeetCode 150 problems whose number is not among the user's logged Problems. */
export function candidates(snapshot: Snapshot): Candidate[] {
  const logged = new Set(snapshot.problems.map((p) => p.leetcode_number));
  return NEETCODE_150.filter((p) => !logged.has(p.number)).map(
    ({ number, name, topic, difficulty }) => ({ number, name, topic, difficulty }),
  );
}

/**
 * Keeps the Next problems that are real LeetCode problems (once each), with their name and
 * difficulty from the catalog; null when fewer than 3 are left.
 */
export function checkNext(report: Report): Report | null {
  const seen = new Set<number>();
  const kept: Report["next"] = [];
  for (const problem of report.next) {
    const known = CATALOG.get(problem.number);
    if (!known || seen.has(problem.number)) continue;
    seen.add(problem.number);
    kept.push({ ...problem, name: known.name, difficulty: known.difficulty });
  }
  return kept.length >= 3 ? { ...report, next: kept } : null;
}

/** The allowlist from ASSESSMENT_EMAILS (comma separated); null when it is not set. */
export function parseEmails(raw: string | undefined): string[] | null {
  if (raw === undefined) return null;
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** One tick: never throws for a claimed request's own failure, only for the database's. */
export async function tick({
  db,
  runModel,
  emails,
}: {
  db: AssessmentDb;
  runModel: ModelRunner;
  emails: string[] | null;
}): Promise<TickOutcome> {
  const synced = emails === null ? null : await db.syncUsers(emails);
  const claimed = await db.claim();
  if (!claimed) return { synced, assessment: null };

  const { id } = claimed;
  let report: Report;
  let model: string;
  try {
    const snapshot = await db.snapshot(id);
    const answer = await runModel({ ...snapshot, candidates: candidates(snapshot) });
    const parsed = parseReport(answer.output);
    if (!parsed) throw new ModelRunError(FAILURES.invalid);
    const checked = checkNext(parsed);
    if (!checked) throw new ModelRunError(FAILURES.unknownProblems);
    report = checked;
    model = answer.model;
  } catch (error) {
    const message = error instanceof ModelRunError ? error.message : FAILURES.failed;
    await db.fail(id, message);
    return { synced, assessment: { id, status: "failed", error: message } };
  }
  try {
    await db.complete(id, report, model);
  } catch (error) {
    // Do not leave it running until claim() fails it as stale; the error itself is the caller's.
    await db.fail(id, FAILURES.failed).catch(() => {});
    throw error;
  }
  return { synced, assessment: { id, status: "done" } };
}
