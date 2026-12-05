import {
  insertSubmissions,
  saveAttempt,
  saveProblemWithAttempt,
  storedSubmissions,
} from "@/features/tracker/save-rows";
import type { AttemptStore, SubmissionStore } from "@/lib/extension/api";
import type { ServerClient } from "@/lib/supabase/server";

/** The stores behind `/api/extension/*` writes, as the signed-in user (RLS scopes every query). */
export function submissionStore(supabase: ServerClient): SubmissionStore {
  return {
    attemptExists: async (id) => {
      const { data, error } = await supabase.from("attempts").select("id").eq("id", id);
      if (error) throw error;
      return data.length > 0;
    },
    storedSubmissions: (ids, externalIds) => storedSubmissions(supabase, ids, externalIds),
    insertSubmissions: (rows) => insertSubmissions(supabase, rows),
  };
}

export function attemptStore(supabase: ServerClient): AttemptStore {
  return {
    ...submissionStore(supabase),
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
