/**
 * The import plan (#476): what an Import history means for the user's data. Pure: the server
 * builds the review rows from it, and recomputes it from fresh data for the writes, so the page
 * is never trusted with what exists.
 *
 * - One Attempt per Problem per local day (the user's time zone), across both sites, as the
 *   Extension logs live. Solved? is Imported when the day holds an Accepted Submission (solved
 *   on the site; with hints or a solution is unknown, so it never counts as solved alone), else
 *   No. Minutes, redo and review dates stay empty; nothing is estimated.
 * - A history problem is the user's Problem with the same LeetCode number, else the same name
 *   (as the Extension's Log panel matches). History problems that are one Problem merge.
 * - A Submission already stored (same site and site id) is never written again; a day whose
 *   Attempt exists only gets the missing Submissions, the latest first up to 50 per Attempt.
 */
import type { SolveStatus } from "@/lib/enums";
import { matchProblem, type ProblemFacts, type ProblemSite } from "@/lib/extension/problem-facts";
import { MAX_SUBMISSIONS_PER_ATTEMPT } from "@/lib/extension/submission-request";
import type { ImportHistory, ImportSubmission } from "./history";

export type ExistingData = {
  problems: { id: string; name: string; leetcode_number: number | null }[];
  attempts: {
    id: string;
    problem_id: string;
    attempted_on: string;
    solved: SolveStatus | null;
  }[];
  submissions: { attempt_id: string; site: string; external_id: string | null }[];
  topics: { id: string; name: string }[];
};

/** `new`: nothing of it is in LeetLog · `partly`: some of it is · `existing`: all of it is. */
export type ImportState = "new" | "partly" | "existing";

/** What an Import writes as Solved?: Imported for a day with an Accepted, else No. */
export type ImportedSolve = Extract<SolveStatus, "Imported" | "No">;

export type ReviewAttempt = {
  day: string;
  /** What LeetLog shows after the Import: the user's own for a day in LeetLog, else the Import's. */
  solved: SolveStatus | null;
  sites: ProblemSite[];
  /** Submissions this day brings that LeetLog does not hold yet. */
  newSubmissions: number;
  state: ImportState;
};

export type ReviewProblem = {
  /** The first history key of this Problem: what a selection names. */
  key: string;
  /** Every history key that is this Problem (one per site at most): what a batch must carry. */
  keys: string[];
  facts: ProblemFacts;
  /** The user's Problem it goes to, or null for a new one. */
  problemId: string | null;
  state: ImportState;
  /** Newest first. */
  attempts: ReviewAttempt[];
};

/** What the user chose: per Problem (its review key), the days to import. */
export type ImportSelection = { key: string; days: string[] }[];

export type ProblemWrite = {
  id: string;
  name: string;
  leetcode_number: number | null;
  url: string;
  difficulty: ProblemFacts["difficulty"];
  topic_id: string | null;
};
export type AttemptWrite = {
  id: string;
  problem_id: string;
  attempted_on: string;
  solved: ImportedSolve;
};
export type SubmissionWrite = Omit<ImportSubmission, "id" | "problem"> & {
  id: string;
  attempt_id: string;
};
export type ImportWrites = {
  problems: ProblemWrite[];
  attempts: AttemptWrite[];
  submissions: SubmissionWrite[];
  sites: ProblemSite[];
};

type Day = {
  day: string;
  attemptId: string | null;
  /** The stored Attempt's Solved?, for a day in LeetLog. */
  storedSolved: SolveStatus | null;
  submissions: ImportSubmission[];
  fresh: ImportSubmission[];
};
type Group = {
  key: string;
  keys: string[];
  facts: ProblemFacts;
  problemId: string | null;
  days: Day[];
};

const storedKey = (site: string, externalId: string) => `${site}\u0000${externalId}`;

/** The calendar day of an instant in a time zone (UTC when the zone is unknown). */
export function localDay(instant: string, timeZone: string): string {
  const date = new Date(instant);
  try {
    return date.toLocaleDateString("en-CA", { timeZone });
  } catch {
    return date.toLocaleDateString("en-CA", { timeZone: "UTC" });
  }
}

/** One Problem's identity in the history: its number, else its name. */
const identity = (facts: ProblemFacts) =>
  facts.number !== null ? `#${facts.number}` : `n:${facts.name.trim().toLowerCase()}`;

function groups(history: ImportHistory, existing: ExistingData, timeZone: string): Group[] {
  const stored = new Set(
    existing.submissions.flatMap((s) =>
      s.external_id === null ? [] : [storedKey(s.site, s.external_id)],
    ),
  );
  const byIdentity = new Map<string, Group>();
  const groupOfKey = new Map<string, Group>();
  for (const problem of history.problems) {
    const id = identity(problem.facts);
    let group = byIdentity.get(id);
    if (!group) {
      // A LeetCode problem's facts win over NeetCode's for the same Problem.
      group = {
        key: problem.key,
        keys: [],
        facts: problem.facts,
        problemId: matchProblem(problem.facts, existing.problems)?.id ?? null,
        days: [],
      };
      byIdentity.set(id, group);
    } else if (group.facts.site !== "leetcode" && problem.facts.site === "leetcode") {
      group.facts = problem.facts;
    }
    group.keys.push(problem.key);
    groupOfKey.set(problem.key, group);
  }
  const seen = new Set<string>();
  for (const submission of history.submissions) {
    const group = groupOfKey.get(submission.problem);
    const key = storedKey(submission.site, submission.external_id);
    if (!group || seen.has(key)) continue;
    seen.add(key);
    const day = localDay(submission.submitted_at, timeZone);
    let entry = group.days.find((d) => d.day === day);
    if (!entry) {
      const attempt = group.problemId
        ? existing.attempts.find((a) => a.problem_id === group.problemId && a.attempted_on === day)
        : undefined;
      entry = {
        day,
        attemptId: attempt?.id ?? null,
        storedSolved: attempt?.solved ?? null,
        submissions: [],
        fresh: [],
      };
      group.days.push(entry);
    }
    entry.submissions.push(submission);
    if (!stored.has(key)) entry.fresh.push(submission);
  }
  for (const group of byIdentity.values()) group.days.sort((a, b) => b.day.localeCompare(a.day));
  return [...byIdentity.values()].filter((group) => group.days.length > 0);
}

/** The Submissions a day may still write: the newest, up to 50 per Attempt with those stored. */
function writable(day: Day, existing: ExistingData): ImportSubmission[] {
  const held = day.attemptId
    ? existing.submissions.filter((s) => s.attempt_id === day.attemptId).length
    : 0;
  const room = Math.max(0, MAX_SUBMISSIONS_PER_ATTEMPT - held);
  return [...day.fresh]
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    .slice(0, room)
    .reverse();
}

const importedSolve = (day: Day): ImportedSolve =>
  day.submissions.some((s) => s.status === "accepted") ? "Imported" : "No";

function dayState(day: Day, existing: ExistingData): ImportState {
  if (!day.attemptId) return "new";
  return writable(day, existing).length > 0 ? "partly" : "existing";
}

/** The review rows of the Import page: every Problem of the history and its days, newest first. */
export function planImport(
  history: ImportHistory,
  existing: ExistingData,
  timeZone: string,
): ReviewProblem[] {
  return groups(history, existing, timeZone).map((group) => {
    const attempts = group.days.map(
      (day): ReviewAttempt => ({
        day: day.day,
        solved: day.attemptId ? day.storedSolved : importedSolve(day),
        sites: [...new Set(day.submissions.map((s) => s.site))].sort(),
        newSubmissions: writable(day, existing).length,
        state: dayState(day, existing),
      }),
    );
    const states = new Set(attempts.map((attempt) => attempt.state));
    const state: ImportState = !group.problemId
      ? "new"
      : states.size === 1 && states.has("existing")
        ? "existing"
        : "partly";
    return {
      key: group.key,
      keys: group.keys,
      facts: group.facts,
      problemId: group.problemId,
      state,
      attempts,
    };
  });
}

/**
 * The rows to write for a selection: new Problems, new Attempts and the missing Submissions.
 * Days that are already in LeetLog, and keys or days the history does not hold, write nothing.
 */
export function importWrites(
  history: ImportHistory,
  existing: ExistingData,
  timeZone: string,
  selection: ImportSelection,
  newId: () => string,
): ImportWrites {
  const chosen = new Map(selection.map((item) => [item.key, new Set(item.days)]));
  const topicIds = new Map(existing.topics.map((t) => [t.name.trim().toLowerCase(), t.id]));
  // Every site the history was read from counts as imported, even when it brought nothing new.
  const sites = [...new Set(history.submissions.map((s) => s.site))].sort();
  const writes: ImportWrites = { problems: [], attempts: [], submissions: [], sites };
  for (const group of groups(history, existing, timeZone)) {
    const days = chosen.get(group.key);
    if (!days) continue;
    let problemId = group.problemId;
    for (const day of group.days) {
      if (!days.has(day.day)) continue;
      const rows = writable(day, existing);
      if (!rows.length) continue;
      if (!problemId) {
        problemId = newId();
        writes.problems.push({
          id: problemId,
          name: group.facts.name,
          leetcode_number: group.facts.number,
          url: group.facts.url,
          difficulty: group.facts.difficulty,
          topic_id: group.facts.topic
            ? (topicIds.get(group.facts.topic.trim().toLowerCase()) ?? null)
            : null,
        });
      }
      let attemptId = day.attemptId;
      if (!attemptId) {
        attemptId = newId();
        writes.attempts.push({
          id: attemptId,
          problem_id: problemId,
          attempted_on: day.day,
          solved: importedSolve(day),
        });
      }
      for (const { problem: _problem, ...submission } of rows) {
        writes.submissions.push({ ...submission, id: newId(), attempt_id: attemptId });
      }
    }
  }
  return writes;
}
