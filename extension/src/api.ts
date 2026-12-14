import type { AppendedSubmissions, SubmissionsRequest } from "@/lib/extension/submission-request";
import { isObject } from "./is-object";
import type { Answer, Context, Failure, Message, Result, Saved } from "./protocol";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

function isContext(value: unknown): value is Context {
  return (
    isObject(value) &&
    Array.isArray(value.problems) &&
    Array.isArray(value.topics) &&
    typeof value.canCreateProblem === "boolean"
  );
}

function isSaved(value: unknown): value is Saved {
  return (
    isObject(value) && typeof value.problemId === "string" && typeof value.attemptId === "string"
  );
}

const isAppended = (value: unknown): value is AppendedSubmissions =>
  isObject(value) && typeof value.attemptId === "string";

/** A failing answer as the contract words it: `{ error, code }`. */
function failure(status: number, body: unknown): Failure {
  const code = isObject(body) ? body.code : undefined;
  const error =
    isObject(body) && typeof body.error === "string" ? body.error : `LeetLog answered ${status}`;
  if (code === "signed_out" || status === 401) return { kind: "signed_out" };
  if (code === "read_only") return { kind: "read_only" };
  if (code === "limit" || status === 402) return { kind: "limit" };
  if (code === "invalid" || status === 400) return { kind: "invalid", error };
  return { kind: "server", error };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

type Leetlog = { origin: string; fetch: Fetch };

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/**
 * One call to LeetLog as the signed-in user: the browser's LeetLog session cookie goes along
 * (ADR 0018). Only the background worker calls LeetLog: from an extension page inside another
 * site's frame the cookie would count as third-party.
 */
async function call<T>(
  { origin, fetch }: Leetlog,
  path: string,
  init: RequestInit,
  valid: (body: unknown) => body is T,
): Promise<Result<T>> {
  let response: Response;
  try {
    response = await fetch(`${origin}${path}`, {
      ...init,
      credentials: "include",
      cache: "no-store",
      // A signed-out page request would be sent to Log in; the API itself answers 401.
      redirect: "manual",
    });
  } catch {
    return { kind: "network" };
  }
  if (response.type === "opaqueredirect") return { kind: "signed_out" };
  const body = await readJson(response);
  if (!response.ok) return failure(response.status, body);
  return valid(body)
    ? { kind: "ok", value: body }
    : { kind: "server", error: "LeetLog answered something unexpected" };
}

/** Asks LeetLog what a panel message wants. */
export function askLeetlog<M extends Message>(message: M, leetlog: Leetlog): Promise<Answer<M>> {
  const answer =
    message.type === "context"
      ? call(leetlog, "/api/extension/context", { method: "GET" }, isContext)
      : call(leetlog, "/api/extension/attempts", post(message.body), isSaved);
  return answer as Promise<Answer<M>>;
}

/** Appends Submissions to one of the user's Attempts (`POST /api/extension/submissions`). */
export function appendSubmissions(
  body: SubmissionsRequest,
  leetlog: Leetlog,
): Promise<Result<AppendedSubmissions>> {
  return call(leetlog, "/api/extension/submissions", post(body), isAppended);
}
