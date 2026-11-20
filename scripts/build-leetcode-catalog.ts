/**
 * Builds src/data/leetcode-problems.json, the catalog behind the tracker's
 * "Log an attempt" picker: [{ n: number, t: title, s: slug, d: "E" | "M" | "H" }].
 *
 *   pnpm catalog:build                       # NeetCode 150 + seed extras only
 *   pnpm catalog:build path/to/problems.json # merge a full LeetCode list
 *
 * The optional input is a JSON array (or { questions: [...] }) of objects with
 * any of these field names: frontendQuestionId|questionFrontendId|id|number,
 * title, titleSlug|slug, difficulty ("Easy"/"Medium"/"Hard"). It is treated
 * as data only: validated field by field, nothing in it is executed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXTRA_PROBLEMS, NEETCODE_150, neetcodeUrl } from "../src/lib/knowledge/neetcode150";

type Entry = { n: number; t: string; s: string; d: "E" | "M" | "H" };
const out = new Map<number, Entry>();
const short = (difficulty: string) => (difficulty[0]?.toUpperCase() as Entry["d"]) ?? "M";
const slugOf = (url: string) => url.replace(/\/$/, "").split("/").pop() ?? "";

for (const problem of [...NEETCODE_150, ...EXTRA_PROBLEMS]) {
  out.set(problem.number, {
    n: problem.number,
    t: problem.name,
    s: slugOf(neetcodeUrl(problem)),
    d: short(problem.difficulty),
  });
}

const source = process.argv[2];
if (source) {
  const raw = JSON.parse(readFileSync(source, "utf8"));
  const list: Record<string, unknown>[] = Array.isArray(raw)
    ? raw
    : (raw.questions ?? raw.data ?? []);
  let added = 0;
  for (const item of list) {
    const number = Number(
      item.frontendQuestionId ?? item.questionFrontendId ?? item.id ?? item.number,
    );
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const slug = String(item.titleSlug ?? item.slug ?? "").trim();
    const difficulty = String(item.difficulty ?? "");
    if (!Number.isInteger(number) || number <= 0 || !title || !/^[a-z0-9-]+$/.test(slug)) continue;
    if (!/^(Easy|Medium|Hard)$/i.test(difficulty)) continue;
    // Titles from the dataset win over our NeetCode names, so they match LeetCode exactly.
    out.set(number, { n: number, t: title.slice(0, 200), s: slug, d: short(difficulty) });
    added++;
  }
  console.log(`Merged ${added} problems from ${source}.`);
}

const entries = [...out.values()].sort((a, b) => a.n - b.n);
writeFileSync(
  join(import.meta.dirname, "../src/data/leetcode-problems.json"),
  `${JSON.stringify(entries)}\n`,
);
console.log(`Wrote ${entries.length} problems to src/data/leetcode-problems.json.`);
