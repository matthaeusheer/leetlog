import { DIFFICULTIES, type Difficulty, SOLVE_STATUSES, type SolveStatus } from "@/lib/enums";
import { COLUMN_LIMITS } from "@/lib/limits";
import type { ProblemFacts, ProblemSite } from "./problem-facts";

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
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const SITES: readonly ProblemSite[] = ["leetcode", "neetcode"];
const MAX_MINUTES = 9999;
/** Far above any LeetCode number; keeps the value inside Postgres `int`. */
const MAX_NUMBER = 1_000_000;
/** A slug is not stored; this only bounds what is read. */
const MAX_SLUG = 200;
/** The database's text limits (src/lib/limits.ts). */
const limit = (column: string) => COLUMN_LIMITS[column] as number;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

class Invalid extends Error {}

type Fields = Record<string, unknown>;

function object(value: unknown, path: string): Fields {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Invalid(`${path} must be an object`);
  }
  return value as Fields;
}

function nullable<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null ? null : read(value);
}

function uuid(value: unknown, path: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new Invalid(`${path} must be a uuid`);
  return value;
}

function text(value: unknown, path: string, max: number, { required = false } = {}): string {
  if (typeof value !== "string") throw new Invalid(`${path} must be text`);
  if (value.length > max) throw new Invalid(`${path} must be at most ${max} characters`);
  if (required && !value.trim()) throw new Invalid(`${path} must not be empty`);
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (!allowed.includes(value as T))
    throw new Invalid(`${path} must be one of ${allowed.join(", ")}`);
  return value as T;
}

function wholeNumber(value: unknown, min: number, max: number): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : undefined;
}

function isoDate(value: unknown, path: string): string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) {
    throw new Invalid(`${path} must be a date (YYYY-MM-DD)`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  // Round-trips only for a day that exists (no 2026-02-30); 2026-13-01 is no date at all.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Invalid(`${path} must be a date (YYYY-MM-DD)`);
  }
  return value;
}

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
  try {
    const raw = object(input, "body");
    const problem = object(raw.problem, "problem");
    return {
      ok: true,
      value: {
        problem: {
          id: uuid(problem.id, "problem.id"),
          facts: facts(problem.facts),
          topic_id: nullable(problem.topic_id, (id) => uuid(id, "problem.topic_id")),
          difficulty: nullable(problem.difficulty, (d) =>
            oneOf(d, DIFFICULTIES, "problem.difficulty"),
          ),
        },
        attempt: attempt(raw.attempt),
      },
    };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    throw error;
  }
}
