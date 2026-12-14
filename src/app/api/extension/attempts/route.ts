import {
  authorize,
  checkWriteRequest,
  invalid,
  logAttempt,
  respond,
  serverError,
} from "@/lib/extension/api";
import { parseAttemptRequest } from "@/lib/extension/attempt-request";
import { getViewer } from "@/lib/supabase/server";
import { attemptStore } from "../store";

/** Logs an Attempt from the Extension, with a new Problem when needed (ADR 0018), and its Submissions (ADR 0021). */
export async function POST(request: Request) {
  const refused = checkWriteRequest({
    origin: request.headers.get("origin"),
    contentType: request.headers.get("content-type"),
  });
  if (refused) return respond(refused);
  // A write: the session is verified with the Auth server (as `requireWritableUser`), never a redirect.
  const auth = await authorize(getViewer);
  if (!auth.ok) return respond(auth.answer);
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return respond(invalid("The body must be JSON."));
  }
  const parsed = parseAttemptRequest(json);
  if (!parsed.ok) return respond(invalid(parsed.error));
  try {
    return respond(await logAttempt(attemptStore(auth.viewer.supabase), parsed.value));
  } catch (error) {
    console.error("[extension] logging an attempt failed", error);
    return respond(serverError("Could not log the attempt."));
  }
}
