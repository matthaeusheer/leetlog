import { sortLinks } from "@/features/links/group";
import type { LinkedEntity } from "@/features/links/queries";

/** The kinds a Problem links in its own rows (details and the Tracker's Links column), in order. */
export const PROBLEM_LINK_ROWS = ["template", "pattern"] as const;

/** Each Problem's Template and Pattern links, by Problem id (none: missing). */
export type ProblemLinks = Record<string, LinkedEntity[]>;

/** Only the links of those rows: Templates and Patterns. */
export const rowLinks = (links: LinkedEntity[]) =>
  links.filter((link) => (PROBLEM_LINK_ROWS as readonly string[]).includes(link.kind));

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
