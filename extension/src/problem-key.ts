import type { ProblemFacts } from "@/lib/extension/problem-facts";

/**
 * One key per problem, however it was reached (LeetCode or NeetCode page, the panel's search):
 * by LeetCode number, else by name. Keys drafts and the session's problem state.
 */
export function draftKey(facts: Pick<ProblemFacts, "name" | "number">): string {
  return facts.number !== null
    ? `number:${facts.number}`
    : `name:${facts.name.trim().toLowerCase()}`;
}
