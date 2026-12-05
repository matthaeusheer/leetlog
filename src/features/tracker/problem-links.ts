import { sortLinks } from "@/features/links/group";
import type { LinkedEntity } from "@/features/links/queries";
import { joinFields, type SuggestInput } from "@/features/links/suggest-input";
import type { Attempt, EntityKind, Problem } from "@/lib/types";

/** The kinds a Problem links in its own rows (details and the Tracker's Links column), in order. */
export const PROBLEM_LINK_ROWS = ["template", "pattern"] as const;
type RowKind = (typeof PROBLEM_LINK_ROWS)[number];

/** Each Problem's Template and Pattern links, by Problem id (none: missing). */
export type ProblemLinks = Record<string, LinkedEntity[]>;

const isRowKind = (kind: EntityKind): kind is RowKind =>
  PROBLEM_LINK_ROWS.some((row) => row === kind);

/** Only the links of those rows: Templates and Patterns. */
export const rowLinks = (links: LinkedEntity[]) => links.filter((link) => isRowKind(link.kind));

/** The same links, each in the same state (one still being stored is not the same yet). */
export const sameLinks = (a: LinkedEntity[], b: LinkedEntity[]) => {
  const key = (link: LinkedEntity) => `${link.kind}:${link.id}:${link.pending ? 1 : 0}`;
  const keys = new Set(a.map(key));
  return a.length === b.length && b.every((link) => keys.has(key(link)));
};

/**
 * What a Links cell shows: the first Template (else Pattern) by title, as its rows list them, and
 * how many more there are.
 */
export function linkSummary(links: LinkedEntity[]): { first: LinkedEntity | null; more: number } {
  const own = PROBLEM_LINK_ROWS.flatMap((kind) =>
    sortLinks(links.filter((link) => link.kind === kind)),
  );
  return { first: own[0] ?? null, more: Math.max(own.length - 1, 0) };
}

/**
 * A Problem as the matcher reads it for its Suggested links (Problem details, the Links cell, the
 * Log sheet). A new Problem, not saved yet, has no id.
 */
export const problemSuggestInput = (
  problem: Pick<Problem, "name" | "leetcode_number" | "topic_id"> & { id?: string },
  attempts: Pick<Attempt, "reflection">[],
  links: LinkedEntity[],
): SuggestInput => ({
  kind: "problem",
  ...(problem.id ? { id: problem.id } : {}),
  title: problem.name,
  text: joinFields(...attempts.map((attempt) => attempt.reflection)),
  number: problem.leetcode_number,
  topicIds: problem.topic_id ? [problem.topic_id] : [],
  links: links.map(({ kind, id }) => ({ kind, id })),
});
