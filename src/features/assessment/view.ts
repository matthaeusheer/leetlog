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

const topicKey = (topic: string) => topic.trim().toLowerCase();

export type PlanBlock = {
  /** The Focus Topic and why it was picked; null for the problems outside focus. */
  focus: Report["focus"][number] | null;
  problems: Report["next"];
};

/**
 * The Plan: one block per Focus Topic in focus order, each with its Next problems, then the
 * problems outside focus in one last block. With no Focus Topics, all problems in one block.
 */
export function planBlocks(focus: Report["focus"], next: Report["next"]): PlanBlock[] {
  const keys = new Set(focus.map((item) => topicKey(item.topic)));
  const blocks: PlanBlock[] = focus.map((item) => ({
    focus: item,
    problems: next.filter((problem) => topicKey(problem.topic) === topicKey(item.topic)),
  }));
  const rest = next.filter((problem) => !keys.has(topicKey(problem.topic)));
  return rest.length > 0 ? [...blocks, { focus: null, problems: rest }] : blocks;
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
