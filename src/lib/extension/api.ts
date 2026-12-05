/**
 * The decisions behind `/api/extension/*` (docs/adr/0018, docs/specs/browser-extension-grill.md),
 * without Next or a database: the route handlers only read the request, call these and answer.
 */
import type { SaveError } from "@/features/tracker/save-rows";
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import { canCreateProblem, isLimitError, limitState } from "@/lib/billing/limit";
import { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import { DemoUnavailableError } from "@/lib/demo/token-cache";
import { friendlyDbError } from "@/lib/limits";
import type { Attempt, Problem, Topic } from "@/lib/types";
import type { AttemptRequest } from "./attempt-request";
import { matchProblem } from "./problem-facts";
import {
  type AppendedSubmissions,
  MAX_SUBMISSIONS_PER_ATTEMPT,
  type SubmissionInput,
  type SubmissionsRequest,
} from "./submission-request";

export type ErrorCode =
  | "invalid"
  | "signed_out"
  | "read_only"
  | "forbidden_origin"
  | "limit"
  | "server_error";

export type ApiError = { status: number; body: { error: string; code: ErrorCode } };
export type Answer<T> = { status: 200; body: T } | ApiError;

export type LoggedAttempt = { problemId: string; attemptId: string; created: boolean };

type ProblemSummary = Pick<Problem, "id" | "name" | "leetcode_number" | "difficulty" | "topic_id">;
type TopicSummary = Pick<Topic, "id" | "name" | "hue">;
export type ExtensionContext = {
  problems: ProblemSummary[];
  topics: TopicSummary[];
  canCreateProblem: boolean;
};

/** A Submission as it is inserted: the Extension's, in one Attempt. */
export type SubmissionRow = SubmissionInput & { attempt_id: string };
/** What tells a stored Submission apart: its id, and LeetCode's id per site. */
export type StoredSubmission = { id: string; site: string; external_id: string | null };

/** What saving Submissions needs from the database, as the signed-in user (RLS scopes it). */
export type SubmissionStore = {
  attemptExists(id: string): Promise<boolean>;
  /** The user's stored Submissions with one of these ids or LeetCode ids. */
  storedSubmissions(ids: string[], externalIds: string[]): Promise<StoredSubmission[]>;
  insertSubmissions(rows: SubmissionRow[]): Promise<SaveError | null>;
};

/** What logging an Attempt needs from the database, as the signed-in user (RLS scopes it). */
export type AttemptStore = SubmissionStore & {
  problems(): Promise<Pick<Problem, "id" | "name" | "leetcode_number">[]>;
  topicIds(): Promise<string[]>;
  saveAttempt(attempt: Attempt): Promise<SaveError | null>;
  saveProblemWithAttempt(problem: Problem, attempt: Attempt): Promise<SaveError | null>;
};

const EXTENSION_ORIGIN = "chrome-extension://";

const fail = (status: number, code: ErrorCode, error: string): ApiError => ({
  status,
  body: { error, code },
});

export const invalid = (error: string) => fail(400, "invalid", error);
export const serverError = (error: string) => fail(500, "server_error", error);

/**
 * A write is taken only from an extension page, as JSON (ADR 0018): a web page cannot send that
 * Origin, and a cross-site form cannot send JSON without a preflight we never answer.
 */
export function checkWriteRequest(headers: {
  origin: string | null;
  contentType: string | null;
}): ApiError | null {
  if (!headers.origin?.startsWith(EXTENSION_ORIGIN)) {
    return fail(403, "forbidden_origin", "Only the LeetLog extension may log attempts here.");
  }
  const mediaType = headers.contentType?.split(";")[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") return invalid("The body must be JSON.");
  return null;
}

/**
 * The signed-in user, or the answer for everyone else: 401 signed out, 403 for the read-only Demo
 * (also when it cannot sign in), 500 when the session cannot be read. Never a redirect: the
 * Extension reads JSON (ADR 0018).
 */
export async function authorize<V extends { kind: "user" | "demo" }>(
  load: () => Promise<V | null>,
): Promise<{ ok: true; viewer: V } | { ok: false; answer: ApiError }> {
  let viewer: V | null;
  try {
    viewer = await load();
  } catch (error) {
    if (error instanceof DemoUnavailableError) {
      return { ok: false, answer: fail(403, "read_only", DEMO_READONLY_MESSAGE) };
    }
    console.error("[extension] reading the session failed", error);
    return { ok: false, answer: serverError("Could not read your session.") };
  }
  if (!viewer) return { ok: false, answer: fail(401, "signed_out", SIGNED_OUT_MESSAGE) };
  if (viewer.kind === "demo") {
    return { ok: false, answer: fail(403, "read_only", DEMO_READONLY_MESSAGE) };
  }
  return { ok: true, viewer };
}

/** A database refusal as an answer: the Free limit, a value it rejects, or anything else. */
function saveFailure(error: SaveError): ApiError {
  if (isLimitError(error)) return fail(402, "limit", "No problems left on Free.");
  if (error.hint === SUBMISSION_LIMIT) {
    return invalid(`An attempt holds at most ${MAX_SUBMISSIONS_PER_ATTEMPT} submissions.`);
  }
  if (error.orphan) {
    return serverError("The problem was saved without its attempt. Try again to complete it.");
  }
  // Check constraint, a Topic that is gone, a value Postgres cannot read.
  if (error.code === "23514" || error.code === "23503" || error.code === "22P02") {
    return invalid(friendlyDbError(error));
  }
  return serverError(error.message);
}

function newProblem(request: AttemptRequest["problem"]): Problem {
  const { facts } = request;
  return {
    id: request.id,
    name: facts.name,
    leetcode_number: facts.number,
    url: facts.url,
    topic_id: request.topic_id,
    difficulty: request.difficulty ?? facts.difficulty,
    solved_before: null,
    catalog_position: null,
    created_at: "",
    updated_at: "",
  };
}

/** Unique violation: here, another request saved a Problem with this number or name first. */
const DUPLICATE = "23505";
/** The hint of the database's refusal of a 51st Submission in an Attempt. */
const SUBMISSION_LIMIT = "submission_limit_reached";

/**
 * Logs the Attempt to the user's Problem these facts are about, or with a new Problem made from
 * them. Repeating the same request is safe: the Problem it created then matches, and the
 * Attempt's id is saved again in place (save-rows.ts). `created` stays true for that repeat.
 * When another request created the same Problem in between, the Attempt goes to that one.
 */
export async function logAttempt(
  store: AttemptStore,
  request: AttemptRequest,
): Promise<Answer<LoggedAttempt>> {
  const problems = await store.problems();
  const match = matchProblem(request.problem.facts, problems);
  if (match) return saveToProblem(store, request, match.id);

  const { id, topic_id: topicId } = request.problem;
  // The Tracker's saving updates a row it finds under this id: it must not be another Problem.
  if (problems.some((problem) => problem.id === id)) {
    return invalid("problem.id is one of your other Problems");
  }
  // RLS does not check where a Topic id points; only the user's own Topics are taken.
  if (topicId !== null && !(await store.topicIds()).includes(topicId)) {
    return invalid("problem.topic_id is not one of your Topics");
  }
  const error = await store.saveProblemWithAttempt(
    newProblem(request.problem),
    attemptRow(request, id),
  );
  if (error?.code === DUPLICATE) {
    const winner = matchProblem(request.problem.facts, await store.problems());
    if (winner) return saveToProblem(store, request, winner.id);
  }
  return error ? saveFailure(error) : withSubmissions(store, request, id);
}

function attemptRow(request: AttemptRequest, problemId: string): Attempt {
  // Timestamps are set by the database; not sent (save-rows.ts).
  return {
    ...request.attempt,
    problem_id: problemId,
    review_on: null,
    created_at: "",
    updated_at: "",
  };
}

async function saveToProblem(
  store: AttemptStore,
  request: AttemptRequest,
  problemId: string,
): Promise<Answer<LoggedAttempt>> {
  const error = await store.saveAttempt(attemptRow(request, problemId));
  return error ? saveFailure(error) : withSubmissions(store, request, problemId);
}

/**
 * The saved Attempt's Submissions, then the answer. When they fail, the Attempt stays saved and
 * the answer is the failure: the Extension sends the same request again, which saves the Attempt
 * in place and skips the Submissions already stored.
 */
async function withSubmissions(
  store: AttemptStore,
  request: AttemptRequest,
  problemId: string,
): Promise<Answer<LoggedAttempt>> {
  const submissions = request.submissions ?? [];
  if (submissions.length) {
    const error = await saveSubmissions(store, request.attempt.id, submissions);
    if (error) return saveFailure(error);
  }
  return logged(request, problemId);
}

const sameSubmit = (a: StoredSubmission, b: StoredSubmission) =>
  a.id === b.id || (a.external_id !== null && a.site === b.site && a.external_id === b.external_id);

/** The Submissions not stored yet, each submit once (by id, and by LeetCode id per site). */
async function unsaved(
  store: SubmissionStore,
  submissions: SubmissionInput[],
): Promise<SubmissionInput[]> {
  const externalIds = submissions.flatMap((s) => (s.external_id === null ? [] : [s.external_id]));
  const known: StoredSubmission[] = [
    ...(await store.storedSubmissions(
      submissions.map((s) => s.id),
      [...new Set(externalIds)],
    )),
  ];
  const fresh: SubmissionInput[] = [];
  for (const submission of submissions) {
    if (known.some((row) => sameSubmit(row, submission))) continue;
    known.push(submission);
    fresh.push(submission);
  }
  return fresh;
}

/**
 * Inserts the Submissions this Attempt does not hold yet; repeating it stores nothing twice. When
 * another request stored one of the same LeetCode submits in between, the insert fails on the key
 * and is tried once more without it.
 */
async function saveSubmissions(
  store: SubmissionStore,
  attemptId: string,
  submissions: SubmissionInput[],
): Promise<SaveError | null> {
  let error: SaveError | null = null;
  for (let tries = 0; tries < 2; tries++) {
    const rows = (await unsaved(store, submissions)).map((s) => ({ ...s, attempt_id: attemptId }));
    if (!rows.length) return null;
    error = await store.insertSubmissions(rows);
    if (error?.code !== DUPLICATE) return error;
  }
  return error;
}

/**
 * Adds Submissions to one of the user's Attempts. Which one is the Extension's choice (the Attempt
 * it saved that same day, ADR 0021); any Attempt of the user's is taken.
 */
export async function appendSubmissions(
  store: SubmissionStore,
  request: SubmissionsRequest,
): Promise<Answer<AppendedSubmissions>> {
  // RLS refuses a row in someone else's Attempt too; this names it, as for a Topic.
  if (!(await store.attemptExists(request.attempt_id))) {
    return invalid("attempt_id is not one of your Attempts");
  }
  const error = await saveSubmissions(store, request.attempt_id, request.submissions);
  return error ? saveFailure(error) : { status: 200, body: { attemptId: request.attempt_id } };
}

function logged(request: AttemptRequest, problemId: string): Answer<LoggedAttempt> {
  return {
    status: 200,
    body: {
      problemId,
      attemptId: request.attempt.id,
      created: problemId === request.problem.id,
    },
  };
}

/** What the Log panel needs: the user's Problems and Topics, and whether a new Problem fits. */
export function contextBody(input: {
  problems: ProblemSummary[];
  topics: TopicSummary[];
  plan: string;
}): ExtensionContext {
  return {
    problems: input.problems.map(({ id, name, leetcode_number, difficulty, topic_id }) => ({
      id,
      name,
      leetcode_number,
      difficulty,
      topic_id,
    })),
    topics: input.topics.map(({ id, name, hue }) => ({ id, name, hue })),
    canCreateProblem: canCreateProblem(limitState(input.plan, input.problems.length)),
  };
}

/** The JSON answer; never stored by a cache, and no CORS headers (ADR 0018). */
export function respond(answer: { status: number; body: unknown }): Response {
  return Response.json(answer.body, {
    status: answer.status,
    headers: { "Cache-Control": "no-store" },
  });
}
