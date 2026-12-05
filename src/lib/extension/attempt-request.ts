import { DIFFICULTIES, type Difficulty, SOLVE_STATUSES, type SolveStatus } from "@/lib/enums";
import {
  Invalid,
  isoDate,
  limit,
  nullable,
  object,
  oneOf,
  type Parsed,
  parse,
  text,
  uuid,
  wholeNumber,
} from "./fields";
import type { ProblemFacts, ProblemSite } from "./problem-facts";
import { readSubmissions, type SubmissionInput } from "./submission-request";

export type { Parsed } from "./fields";

/** The body of `POST /api/extension/attempts` (docs/specs/browser-extension-grill.md). */
export type AttemptRequest = {
  problem: {
    /** The client's id for the Problem, used only when it is new. */
    id: string;
    facts: ProblemFacts;
    topic_id: string | null;
    difficulty: Difficulty | null;
  };
  attempt: {
    id: string;
    attempted_on: string;
    time_taken_min: number | null;
    solved: SolveStatus | null;
    redo_on: string | null;
    reflection: string | null;
  };
  /** Judged submits saved with the Attempt (ADR 0021); absent from a request without any. */
  submissions?: SubmissionInput[];
};

const SITES: readonly ProblemSite[] = ["leetcode", "neetcode"];
const MAX_MINUTES = 9999;
/** Far above any LeetCode number; keeps the value inside Postgres `int`. */
const MAX_NUMBER = 1_000_000;
/** A slug is not stored; this only bounds what is read. */
const MAX_SLUG = 200;

function httpUrl(value: unknown, path: string): string {
  const raw = text(value, path, limit("problems.url"), { required: true });
  let protocol = "";
  try {
    protocol = new URL(raw).protocol;
  } catch {}
  if (protocol !== "https:" && protocol !== "http:")
    throw new Invalid(`${path} must be an http(s) URL`);
  return raw;
}

function facts(value: unknown): ProblemFacts {
  const raw = object(value, "problem.facts");
  const number = nullable(raw.number, (number) => {
    const valid = wholeNumber(number, 1, MAX_NUMBER);
    if (valid === undefined)
      throw new Invalid("problem.facts.number must be a whole number from 1");
    return valid;
  });
  return {
    site: oneOf(raw.site, SITES, "problem.facts.site"),
    slug: text(raw.slug, "problem.facts.slug", MAX_SLUG, { required: true }),
    name: text(raw.name, "problem.facts.name", limit("problems.name"), {
      required: true,
    }).trim(),
    number,
    difficulty: nullable(raw.difficulty, (d) => oneOf(d, DIFFICULTIES, "problem.facts.difficulty")),
    topic: nullable(raw.topic, (t) => text(t, "problem.facts.topic", limit("topics.name"))),
    url: httpUrl(raw.url, "problem.facts.url"),
  };
}

function attempt(value: unknown): AttemptRequest["attempt"] {
  const raw = object(value, "attempt");
  const reflection = nullable(raw.reflection, (r) =>
    text(r, "attempt.reflection", limit("attempts.reflection")),
  );
  return {
    id: uuid(raw.id, "attempt.id"),
    attempted_on: isoDate(raw.attempted_on, "attempt.attempted_on"),
    time_taken_min: nullable(raw.time_taken_min, (minutes) => {
      const valid = wholeNumber(minutes, 0, MAX_MINUTES);
      if (valid === undefined) {
        throw new Invalid(`attempt.time_taken_min must be whole minutes from 0 to ${MAX_MINUTES}`);
      }
      return valid;
    }),
    solved: nullable(raw.solved, (s) => oneOf(s, SOLVE_STATUSES, "attempt.solved")),
    redo_on: nullable(raw.redo_on, (d) => isoDate(d, "attempt.redo_on")),
    // As in the Tracker: no reflection is null, not blank text.
    reflection: reflection?.trim() ? reflection : null,
  };
}

/** Reads an untrusted JSON body: only the known fields, each checked; the first fault is named. */
export function parseAttemptRequest(input: unknown): Parsed<AttemptRequest> {
  return parse(() => {
    const raw = object(input, "body");
    const problem = object(raw.problem, "problem");
    const request: AttemptRequest = {
      problem: {
        id: uuid(problem.id, "problem.id"),
        facts: facts(problem.facts),
        topic_id: nullable(problem.topic_id, (id) => uuid(id, "problem.topic_id")),
        difficulty: nullable(problem.difficulty, (d) =>
          oneOf(d, DIFFICULTIES, "problem.difficulty"),
        ),
      },
      attempt: attempt(raw.attempt),
    };
    // Without the key, the request is the one from before Submissions.
    if (raw.submissions !== undefined) {
      request.submissions = readSubmissions(raw.submissions, "submissions", { min: 0 });
    }
    return request;
  });
}
