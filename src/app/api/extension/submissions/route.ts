import {
  appendSubmissions,
  authorize,
  checkWriteRequest,
  invalid,
  respond,
  serverError,
} from "@/lib/extension/api";
import { parseSubmissionsRequest } from "@/lib/extension/submission-request";
import { getViewer } from "@/lib/supabase/server";
import { submissionStore } from "../store";

/** Appends Submissions to one of the user's Attempts: later submits of a day already saved (ADR 0021). */
export async function POST(request: Request) {
  const refused = checkWriteRequest({
    origin: request.headers.get("origin"),
    contentType: request.headers.get("content-type"),
  });
  if (refused) return respond(refused);
  // A write: the session is verified with the Auth server, never a redirect (ADR 0018).
  const auth = await authorize(getViewer);
  if (!auth.ok) return respond(auth.answer);
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return respond(invalid("The body must be JSON."));
  }
  const parsed = parseSubmissionsRequest(json);
  if (!parsed.ok) return respond(invalid(parsed.error));
  try {
    return respond(await appendSubmissions(submissionStore(auth.viewer.supabase), parsed.value));
  } catch (error) {
    console.error("[extension] saving submissions failed", error);
    return respond(serverError("Could not save the submissions."));
  }
}
