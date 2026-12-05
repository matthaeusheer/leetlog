import { loadTopics } from "@/features/tracker/queries";
import { SIGNED_OUT_MESSAGE } from "@/lib/auth/messages";
import { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import { contextBody, respond, serverError, viewerRefusal } from "@/lib/extension/api";
import { readableUser } from "@/lib/supabase/server";

/** The Extension's Log panel data: the user's Problems, Topics and room for a new Problem (ADR 0018). */
export async function GET() {
  const viewer = await readableUser();
  if (!viewer) return respond(viewerRefusal(SIGNED_OUT_MESSAGE));
  // The Demo cannot log anything, so the panel has nothing to show it.
  if (viewer.kind === "demo") return respond(viewerRefusal(DEMO_READONLY_MESSAGE));
  const { supabase, user } = viewer;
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
