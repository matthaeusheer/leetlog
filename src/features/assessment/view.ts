import { type Report, STANDINGS, type Standing } from "@/lib/assessment/report";
import { leetcodeUrl } from "@/lib/types";
import type { AssessmentState } from "./state";

/** As the worker's `claim()` and `request_assessment()`: older than this is dead. */
const STALE_MS = 15 * 60_000;

export const FAILED = "The last update failed.";
export const NO_ANSWER = "The analyser did not answer.";

export type UpdateStatus = {
  /** The Update in flight: the button is busy and the page refreshes itself. */
  pending: { requestedAt: string } | null;
  /** One red line: why the last Update brought nothing. */
  notice: string | null;
};

// Strictly older, as the SQL (`< now() - interval '15 minutes'`): Update is offered only once
// request_assessment() will take it.
const olderThanStale = (iso: string, now: Date) => now.getTime() - Date.parse(iso) > STALE_MS;

/**
 * Whether an Update is pending or failed. An open request ages out on its own after 15 minutes,
 * so the card says so even while the VM is down and nothing marks it failed.
 */
export function updateStatus(state: AssessmentState, now: Date): UpdateStatus {
  const { open, lastFailure } = state;
  if (open) {
    if (open.status === "requested" && olderThanStale(open.requestedAt, now))
      return { pending: null, notice: NO_ANSWER };
    if (open.status === "running" && open.startedAt && olderThanStale(open.startedAt, now))
      return { pending: null, notice: FAILED };
    return { pending: { requestedAt: open.requestedAt }, notice: null };
  }
  if (!lastFailure) return { pending: null, notice: null };
  const neverStarted = lastFailure.error === "timeout" && !lastFailure.startedAt;
  return { pending: null, notice: neverStarted ? NO_ANSWER : FAILED };
}

const STANDING_LABEL: Record<Standing, string> = {
  strong: "Strong",
  solid: "Solid",
  weak: "Weak",
  untouched: "Untouched",
};

/** The report's Topics by standing, strongest first, in the report's order within a standing. */
export function topicGroups(topics: Report["topics"]) {
  return STANDINGS.map((standing) => ({
    standing,
    label: STANDING_LABEL[standing],
    topics: topics.filter((topic) => topic.standing === standing),
  })).filter((group) => group.topics.length > 0);
}

/**
 * A Next problem on LeetCode: by its catalog slug, else a slug from its name. Builds the URL here
 * rather than importing the catalog module, which this client-side file must not pull in.
 */
export function nextProblemUrl(
  problem: { number: number; name: string },
  slugs: ReadonlyMap<number, string>,
): string {
  const slug = slugs.get(problem.number);
  return leetcodeUrl({
    url: slug ? `https://leetcode.com/problems/${slug}/` : null,
    name: problem.name,
  });
}
