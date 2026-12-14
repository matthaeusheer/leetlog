import "server-only";
import { formatDate } from "@/lib/dates";
import { loadLeetcodeCatalog } from "@/lib/knowledge/leetcode-catalog";
import type { ServerClient } from "@/lib/supabase/server";
import { viewerClock, viewerDay } from "@/lib/timezone";
import {
  ASSESSMENT_COLUMNS,
  type AssessmentRow,
  type AssessmentState,
  assessmentState,
  NOT_ALLOWED,
} from "./state";
import { nextProblemUrl } from "./view";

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

/** The Assessment card's props: the state, read in the viewer's time zone, with problem links. */
export async function loadAssessmentCard(supabase: ServerClient) {
  const state = await loadAssessment(supabase);
  if (!state.allowed) return null;
  const now = new Date();
  const report = state.latest?.report;
  const [date, requestedAt, catalog, profile] = await Promise.all([
    state.latest?.finishedAt ? viewerDay(new Date(state.latest.finishedAt)) : null,
    state.open ? viewerClock(new Date(state.open.requestedAt)) : null,
    report ? loadLeetcodeCatalog() : [],
    supabase.from("profiles").select("interview_goal").maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  const goal = profile.data?.interview_goal ?? null;
  const slugs = new Map(catalog.map((problem) => [problem.number, problem.slug]));
  return {
    state,
    goal,
    /** The goal changed since the shown Assessment: an Update would plan for the new one. */
    goalChanged: state.latest !== null && (state.latest.goal ?? null) !== goal,
    now: now.toISOString(),
    /** When the shown Assessment was made, `DD.MM.YYYY`. */
    date: date && formatDate(date),
    /** When the pending Update was requested, `14:32`. */
    requestedAt,
    problemUrls: Object.fromEntries(
      (report?.next ?? []).map((problem) => [problem.number, nextProblemUrl(problem, slugs)]),
    ) as Record<number, string>,
  };
}

export type AssessmentCardData = NonNullable<Awaited<ReturnType<typeof loadAssessmentCard>>>;
