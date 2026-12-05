import type { Answer, Context, Failure, Message, Result, Saved } from "./protocol";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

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

/**
 * Asks LeetLog what a message wants, as the signed-in user: the browser's LeetLog session cookie
 * goes along (ADR 0018). Only the background worker calls this: from an extension page inside
 * another site's frame the cookie would count as third-party.
 */
export async function askLeetlog<M extends Message>(
  message: M,
  { origin, fetch }: { origin: string; fetch: Fetch },
): Promise<Answer<M>> {
  const request: [string, RequestInit] =
    message.type === "context"
      ? [`${origin}/api/extension/context`, { method: "GET" }]
      : [
          `${origin}/api/extension/attempts`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(message.body),
          },
        ];
  const [url, init] = request;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: "include",
      cache: "no-store",
      // A signed-out page request would be sent to Log in; the API itself answers 401.
      redirect: "manual",
    });
  } catch {
    return { kind: "network" } as Answer<M>;
  }
  if (response.type === "opaqueredirect") return { kind: "signed_out" } as Answer<M>;
  const body = await readJson(response);
  if (!response.ok) return failure(response.status, body) as Answer<M>;
  const valid = message.type === "context" ? isContext(body) : isSaved(body);
  const result: Result<unknown> = valid
    ? { kind: "ok", value: body }
    : { kind: "server", error: "LeetLog answered something unexpected" };
  return result as Answer<M>;
}
