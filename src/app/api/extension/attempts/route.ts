import { saveAttempt, saveProblemWithAttempt } from "@/features/tracker/save-rows";
import {
  type AttemptStore,
  checkWriteRequest,
  invalid,
  logAttempt,
  respond,
  serverError,
  viewerRefusal,
} from "@/lib/extension/api";
import { parseAttemptRequest } from "@/lib/extension/attempt-request";
import { requireWritableUser, type ServerClient } from "@/lib/supabase/server";

function store(supabase: ServerClient): AttemptStore {
  return {
    problems: async () => {
      const { data, error } = await supabase.from("problems").select("id, name, leetcode_number");
      if (error) throw error;
      return data;
    },
    topicIds: async () => {
      const { data, error } = await supabase.from("topics").select("id");
      if (error) throw error;
      return data.map((topic) => topic.id);
    },
    saveAttempt: (attempt) => saveAttempt(supabase, attempt),
    saveProblemWithAttempt: (problem, attempt) =>
      saveProblemWithAttempt(supabase, problem, attempt),
  };
}

/** Logs an Attempt from the Extension, with a new Problem when needed (ADR 0018). */
export async function POST(request: Request) {
  const refused = checkWriteRequest({
    origin: request.headers.get("origin"),
    contentType: request.headers.get("content-type"),
  });
  if (refused) return respond(refused);
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return respond(invalid("The body must be JSON."));
  }
  const parsed = parseAttemptRequest(json);
  if (!parsed.ok) return respond(invalid(parsed.error));

  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return respond(viewerRefusal(writable.error));
  try {
    return respond(await logAttempt(store(writable.supabase), parsed.value));
  } catch (error) {
    console.error("[extension] logging an attempt failed", error);
    return respond(serverError("Could not log the attempt."));
  }
}
