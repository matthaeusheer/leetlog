import { loadTopics } from "@/features/tracker/queries";
import { authorize, contextBody, respond, serverError } from "@/lib/extension/api";
import { getQuickViewer } from "@/lib/supabase/server";

/** The Extension's Log panel data: the user's Problems, Topics and room for a new Problem (ADR 0018). */
export async function GET() {
  // A read: the session's token is enough (RLS scopes every query by it).
  const auth = await authorize(getQuickViewer);
  if (!auth.ok) return respond(auth.answer);
  const { supabase, user } = auth.viewer;
  try {
    const [topics, problems, profile] = await Promise.all([
      loadTopics(supabase),
      supabase
        .from("problems")
        .select("id, name, leetcode_number, difficulty, topic_id")
        .order("name"),
      supabase.from("profiles").select("plan").eq("user_id", user.id).maybeSingle(),
    ]);
    if (problems.error) throw problems.error;
    if (profile.error) throw profile.error;
    const plan = profile.data?.plan ?? "free";
    return respond({ status: 200, body: contextBody({ problems: problems.data, topics, plan }) });
  } catch (error) {
    console.error("[extension] context failed", error);
    return respond(serverError("Could not load your problems."));
  }
}
