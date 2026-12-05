/**
 * The decisions behind `/api/extension/*` (docs/adr/0018, docs/specs/browser-extension-grill.md),
 * without Next or a database: the route handlers only read the request, call these and answer.
 */
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import { canCreateProblem, isLimitError, limitState } from "@/lib/billing/limit";
import type { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import { friendlyDbError } from "@/lib/limits";
import type { Attempt, Problem, Topic } from "@/lib/types";
import type { AttemptRequest } from "./attempt-request";
import { matchProblem } from "./problem-facts";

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
export type ExtensionContext = {
  problems: ProblemSummary[];
  topics: Pick<Topic, "id" | "name" | "hue">[];
  canCreateProblem: boolean;
};

type SaveError = { message: string; code?: string; hint?: string | null };

/** What logging an Attempt needs from the database, as the signed-in user (RLS scopes it). */
export type AttemptStore = {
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

/** Why a viewer may not use the API: signed out, or the read-only Demo. */
export function viewerRefusal(
  error: typeof SIGNED_OUT_MESSAGE | typeof DEMO_READONLY_MESSAGE,
): ApiError {
  return error === SIGNED_OUT_MESSAGE
    ? fail(401, "signed_out", error)
    : fail(403, "read_only", error);
}

/** A database refusal as an answer: the Free limit, a value it rejects, or anything else. */
function saveFailure(error: SaveError): ApiError {
  if (isLimitError(error)) return fail(402, "limit", "No problems left on Free.");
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
    // Set by the database; not sent (save-rows.ts).
    created_at: "",
    updated_at: "",
  };
}

/**
 * Logs the Attempt to the user's Problem these facts are about, or with a new Problem made from
 * them. Repeating the same request is safe: the Problem it created then matches, and the
 * Attempt's id is saved again in place (save-rows.ts). `created` stays true for that repeat.
 */
export async function logAttempt(
  store: AttemptStore,
  request: AttemptRequest,
): Promise<Answer<LoggedAttempt>> {
  const match = matchProblem(request.problem.facts, await store.problems());
  const problemId = match?.id ?? request.problem.id;
  const attempt: Attempt = {
    ...request.attempt,
    problem_id: problemId,
    review_on: null,
    created_at: "",
    updated_at: "",
  };
  let error: SaveError | null;
  if (match) {
    error = await store.saveAttempt(attempt);
  } else {
    const topicId = request.problem.topic_id;
    // RLS does not check where a Topic id points; only the user's own Topics are taken.
    if (topicId !== null && !(await store.topicIds()).includes(topicId)) {
      return invalid("problem.topic_id is not one of your Topics");
    }
    error = await store.saveProblemWithAttempt(newProblem(request.problem), attempt);
  }
  if (error) return saveFailure(error);
  return {
    status: 200,
    body: { problemId, attemptId: attempt.id, created: problemId === request.problem.id },
  };
}

/** What the Log panel needs: the user's Problems and Topics, and whether a new Problem fits. */
export function contextBody(input: {
  problems: ProblemSummary[];
  topics: Pick<Topic, "id" | "name" | "hue">[];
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
