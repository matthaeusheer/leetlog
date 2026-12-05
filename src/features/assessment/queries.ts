import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import {
  ASSESSMENT_COLUMNS,
  type AssessmentRow,
  type AssessmentState,
  assessmentState,
  NOT_ALLOWED,
} from "./state";

/**
 * The signed-in user's Assessment card (ADR 0023): whether they are an Assessment user, their
 * newest done Assessment, the Update in flight and the last failure. RLS returns rows only to
 * Assessment users; the Demo never is one.
 */
export async function loadAssessment(supabase: ServerClient): Promise<AssessmentState> {
  const allowed = await supabase.rpc("is_assessment_user");
  if (allowed.error) throw allowed.error;
  if (!allowed.data) return NOT_ALLOWED;

  const [done, newest] = await Promise.all([
    supabase
      .from("assessments")
      .select(ASSESSMENT_COLUMNS)
      .eq("status", "done")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("assessments")
      .select(ASSESSMENT_COLUMNS)
      .order("requested_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (done.error) throw done.error;
  if (newest.error) throw newest.error;
  return assessmentState(done.data as AssessmentRow | null, newest.data as AssessmentRow | null);
}
