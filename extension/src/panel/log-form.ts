import { type AttemptForm, cleanMinutes } from "@/features/tracker/attempt-form";
import { DIFFICULTIES, type Difficulty, SOLVE_STATUSES, type SolveStatus } from "@/lib/enums";
import { matchProblem, type ProblemFacts } from "@/lib/extension/problem-facts";
import { leetcodeUrl as problemUrl } from "@/lib/types";
import { isObject } from "../is-object";
import type { Prefill } from "../problem-state";
import { leetcodeUrl, PROBLEM_TABLE } from "../problem-table/lookup";
import type { AttemptRequest, ContextProblem, ContextTopic, Saved } from "../protocol";

/** What the Log panel logs to: the problem's facts, and the user's Problem they match (or none: new). */
export type Target = { facts: ProblemFacts; problem: ContextProblem | null };

/** The form as typed, with the ids Save sends: kept, so a retry sends the same Attempt again. */
export type Draft = {
  form: AttemptForm;
  /** A new Problem's Topic and Difficulty (an existing one keeps its own). */
  topicId: string | null;
  difficulty: Difficulty | null;
  problemId: string;
  attemptId: string;
};

/** The slug LeetLog guesses from a name (the Tracker links a Problem without a URL there). */
const slugify = (name: string) =>
  problemUrl({ url: null, name }).split("/").filter(Boolean).pop() ?? "";

export function targetOf(facts: ProblemFacts, problems: ContextProblem[]): Target {
  return { facts, problem: matchProblem(facts, problems) };
}

/** A typed name that is in no list: a custom Problem (its URL guessed as LeetLog does). */
export function customFacts(name: string): ProblemFacts {
  const slug = slugify(name) || "problem";
  return {
    site: "leetcode",
    slug,
    name: name.trim(),
    number: null,
    difficulty: null,
    topic: null,
    url: leetcodeUrl(slug),
  };
}

/** The facts of one of the user's Problems: the table's when it has the LeetCode number. */
export function factsOfProblem(problem: ContextProblem): ProblemFacts {
  const row =
    problem.leetcode_number === null
      ? undefined
      : PROBLEM_TABLE.all.find((entry) => entry.number === problem.leetcode_number);
  const slug = row?.leetcodeSlug ?? (slugify(problem.name) || "problem");
  return {
    site: "leetcode",
    slug,
    name: problem.name,
    number: problem.leetcode_number,
    difficulty: problem.difficulty,
    topic: row?.topic ?? null,
    url: leetcodeUrl(slug),
  };
}

/** Facts handed to the panel (its URL, session storage), read field by field; null if malformed. */
export function readFacts(value: unknown): ProblemFacts | null {
  if (!isObject(value)) return null;
  const { site, slug, name, number, difficulty, topic, url } = value;
  const valid =
    (site === "leetcode" || site === "neetcode") &&
    typeof slug === "string" &&
    typeof name === "string" &&
    name.trim() !== "" &&
    (number === null || (typeof number === "number" && Number.isInteger(number))) &&
    (difficulty === null || DIFFICULTIES.includes(difficulty as Difficulty)) &&
    (topic === null || typeof topic === "string") &&
    typeof url === "string";
  return valid
    ? {
        site,
        slug,
        name,
        number: number as number | null,
        difficulty: difficulty as Difficulty | null,
        topic: topic as string | null,
        url,
      }
    : null;
}

/** A prefill handed to the panel (its URL, the page's answer), read field by field; null if malformed. */
export function readPrefill(value: unknown): Prefill | null {
  if (!isObject(value)) return null;
  const { date, minutes, solved } = value;
  const valid =
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    typeof minutes === "string" &&
    /^\d{0,4}$/.test(minutes) &&
    (solved === null || SOLVE_STATUSES.includes(solved as SolveStatus));
  return valid ? { date, minutes, solved: solved as SolveStatus | null } : null;
}

/** One draft per problem, however it was picked (shared with the content script). */
export { draftKey } from "../problem-key";

export function newDraft(
  target: Target,
  topics: ContextTopic[],
  today: string,
  ids: { problemId: string; attemptId: string },
  /** What the problem page knows: date, Active time, Solved?. */
  prefill: Prefill | null = null,
): Draft {
  const topicName = target.facts.topic?.trim().toLowerCase();
  const topic = topicName
    ? topics.find((candidate) => candidate.name.trim().toLowerCase() === topicName)
    : undefined;
  return {
    form: {
      date: prefill?.date ?? today,
      minutes: prefill?.minutes ?? "",
      solved: prefill?.solved ?? null,
      redo: null,
      reflection: "",
    },
    topicId: topic?.id ?? null,
    difficulty: target.facts.difficulty,
    ...ids,
  };
}

/** What Save posts: no time or a blank reflection is null, as in the Tracker. */
export function attemptRequest(target: Target, draft: Draft): AttemptRequest {
  const minutes = cleanMinutes(draft.form.minutes);
  const isNew = target.problem === null;
  return {
    problem: {
      id: draft.problemId,
      facts: target.facts,
      topic_id: isNew ? draft.topicId : null,
      difficulty: isNew ? draft.difficulty : null,
    },
    attempt: {
      id: draft.attemptId,
      attempted_on: draft.form.date,
      time_taken_min: minutes === "" ? null : Number.parseInt(minutes, 10),
      solved: draft.form.solved,
      redo_on: draft.form.redo,
      reflection: draft.form.reflection.trim() ? draft.form.reflection : null,
    },
  };
}

/** Open in Tracker: the Tracker with the saved Attempt's row highlighted (`base`: LeetLog). */
export const trackerHref = (
  base: string,
  { problemId, attemptId }: Pick<Saved, "problemId" | "attemptId">,
) => `${base}/tracker?${new URLSearchParams({ highlight: problemId, attempt: attemptId })}`;
