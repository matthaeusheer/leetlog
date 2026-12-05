import type { Difficulty } from "@/lib/enums";
import { catalogProblem } from "./neetcode150";

export type LeetcodeProblem = {
  number: number;
  title: string;
  slug: string;
  difficulty: Difficulty;
  /** NeetCode topic, when the problem is in the NeetCode 150 (or seed extras). */
  topic: string | null;
};

const DIFFICULTY = { E: "Easy", M: "Medium", H: "Hard" } as const;

let cache: Promise<LeetcodeProblem[]> | null = null;
let loaded: LeetcodeProblem[] | null = null;

/** The catalog behind "Log an attempt", loaded lazily (see scripts/build-leetcode-catalog.ts). */
export function loadLeetcodeCatalog(): Promise<LeetcodeProblem[]> {
  cache ??= import("@/data/leetcode-problems.json").then((module) => {
    loaded = (module.default as { n: number; t: string; s: string; d: "E" | "M" | "H" }[]).map(
      (entry) => ({
        number: entry.n,
        title: entry.t,
        slug: entry.s,
        difficulty: DIFFICULTY[entry.d],
        topic: catalogProblem(entry.n)?.topic ?? null,
      }),
    );
    return loaded;
  });
  return cache;
}

/** The catalog if it has loaded already, so a picker opened later shows it from the first frame. */
export function loadedLeetcodeCatalog(): LeetcodeProblem[] {
  return loaded ?? [];
}

export function leetcodeProblemUrl(slug: string) {
  return `https://leetcode.com/problems/${slug}/`;
}
