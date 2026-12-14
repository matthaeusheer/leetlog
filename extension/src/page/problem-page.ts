/** Which problem a LeetCode or NeetCode page is about, and its facts. */
import { DIFFICULTIES, type Difficulty } from "@/lib/enums";
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import { isObject } from "../is-object";
import { leetcodeUrl, neetcodeUrl, PROBLEM_TABLE } from "../problem-table/lookup";
import { siteOfOrigin } from "../sites";

/** A problem page: `solutions` when it shows the problem's solutions or editorial. */
export type ProblemPage = { site: ProblemSite; slug: string; solutions: boolean };

/** LeetCode: `/solutions…`, `/editorial…`. NeetCode: `/solution`. */
const SOLUTION_VIEWS: Record<ProblemSite, string[]> = {
  leetcode: ["solutions", "editorial"],
  neetcode: ["solution"],
};

/** The problem a page's URL is about (its `location.origin` and `pathname`), or null. */
export function pageOf(origin: string, pathname: string): ProblemPage | null {
  const site = siteOfOrigin(origin);
  const [, problems, slug, view] = pathname.split("/");
  if (!site || problems !== "problems" || !slug) return null;
  return { site, slug, solutions: SOLUTION_VIEWS[site].includes(view ?? "") };
}

const QUESTION_QUERY =
  "query q($s:String!){question(titleSlug:$s){questionFrontendId title difficulty}}";

/** LeetCode's GraphQL: the question's number, title and difficulty. */
const questionQuery = (slug: string) => ({
  query: QUESTION_QUERY,
  variables: { s: slug },
});

export function factsFromGraphql(slug: string, answer: unknown): ProblemFacts | null {
  const question =
    isObject(answer) && isObject(answer.data) && isObject(answer.data.question)
      ? answer.data.question
      : null;
  if (!question || typeof question.title !== "string" || !question.title.trim()) return null;
  const id = question.questionFrontendId;
  const number = typeof id === "string" && /^\d+$/.test(id) ? Number(id) : null;
  const difficulty = DIFFICULTIES.includes(question.difficulty as Difficulty)
    ? (question.difficulty as Difficulty)
    : null;
  return {
    site: "leetcode",
    slug,
    name: question.title.trim(),
    number,
    difficulty,
    topic: null,
    url: leetcodeUrl(slug),
  };
}

const titleCase = (slug: string) =>
  slug
    .split("-")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

/** The problem's name from the tab title ("Two Sum - LeetCode"), else from its slug. */
function nameOf(title: string, slug: string): string {
  const name = title.replace(/\s*[-|–]\s*(LeetCode|NeetCode)\s*$/i, "").trim();
  return name && !/^(leetcode|neetcode)$/i.test(name) ? name : titleCase(slug);
}

/**
 * The page's problem: the problem table by either site's slug; on LeetCode, else LeetCode's own
 * answer; else a problem known only by its slug and the page's title.
 */
export async function resolveFacts(
  page: ProblemPage,
  { title, graphql }: { title: string; graphql: (body: unknown) => Promise<unknown> },
): Promise<ProblemFacts> {
  const known =
    page.site === "leetcode"
      ? PROBLEM_TABLE.byLeetcodeSlug(page.slug)
      : PROBLEM_TABLE.byNeetcodeSlug(page.slug);
  if (known) return known;
  if (page.site === "leetcode") {
    try {
      const asked = factsFromGraphql(page.slug, await graphql(questionQuery(page.slug)));
      if (asked) return asked;
    } catch {}
  }
  return {
    site: page.site,
    slug: page.slug,
    name: nameOf(title, page.slug),
    number: null,
    difficulty: null,
    topic: null,
    url: page.site === "leetcode" ? leetcodeUrl(page.slug) : neetcodeUrl(page.slug),
  };
}
