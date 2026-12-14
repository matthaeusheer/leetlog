import { parseReport, type Report } from "@/lib/assessment/report";
import type { Database } from "@/lib/database.types";

type Row = Database["public"]["Tables"]["assessments"]["Row"];

/** The columns the page reads of an Assessment. */
export type AssessmentRow = Pick<
  Row,
  | "id"
  | "status"
  | "requested_at"
  | "started_at"
  | "finished_at"
  | "error"
  | "report"
  | "model"
  | "goal"
>;
export const ASSESSMENT_COLUMNS =
  "id, status, requested_at, started_at, finished_at, error, report, model, goal";

export type OpenStatus = "requested" | "running";

/** What the Assessment card shows. `allowed` false: no card at all. */
export type AssessmentState = {
  allowed: boolean;
  /** The newest done Assessment; `report` null when it cannot be shown. */
  latest: {
    id: string;
    finishedAt: string | null;
    model: string | null;
    /** The Interview goal it was requested under. */
    goal: string | null;
    report: Report | null;
  } | null;
  /** The Update in flight, if any. */
  open: { status: OpenStatus; requestedAt: string; startedAt: string | null } | null;
  /**
   * The newest request, when it failed (so it is newer than any done Assessment). `startedAt`
   * null: the worker never picked it up.
   */
  lastFailure: { error: string; startedAt: string | null; finishedAt: string | null } | null;
};

export const NOT_ALLOWED: AssessmentState = {
  allowed: false,
  latest: null,
  open: null,
  lastFailure: null,
};

/** The card's state from the newest done Assessment and the newest request of any status. */
export function assessmentState(
  latestDone: AssessmentRow | null,
  newest: AssessmentRow | null,
): AssessmentState {
  const isOpen = newest?.status === "requested" || newest?.status === "running";
  return {
    allowed: true,
    latest: latestDone && {
      id: latestDone.id,
      finishedAt: latestDone.finished_at,
      model: latestDone.model,
      goal: latestDone.goal,
      report: parseReport(latestDone.report),
    },
    open: isOpen
      ? {
          status: newest.status as OpenStatus,
          requestedAt: newest.requested_at,
          startedAt: newest.started_at,
        }
      : null,
    lastFailure:
      newest?.status === "failed"
        ? {
            error: newest.error ?? "failed",
            startedAt: newest.started_at,
            finishedAt: newest.finished_at,
          }
        : null,
  };
}
