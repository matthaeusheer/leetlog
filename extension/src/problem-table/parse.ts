/**
 * The problem table: NeetCode's catalog as the Extension ships it (`problem-table.json`, built by
 * `pnpm ext:problems`). Compact: Topic names once, then one row per problem.
 */
export type ProblemTable = {
  /** LeetLog Topic names, indexed by the rows. */
  topics: string[];
  rows: ProblemRow[];
};

/**
 * `[neetcodeSlug, leetcodeSlug ("" when the same), leetcodeNumber, name, difficulty, topicIndex]`.
 */
export type ProblemRow = [string, string, number | null, string, "E" | "M" | "H", number];

/** NeetCode's topic names where LeetLog's default Topics shorten them. */
const TOPIC_NAMES: Record<string, string> = {
  "Heap / Priority Queue": "Heap / Prio Queue",
  "1-D Dynamic Programming": "1-D DP",
  "2-D Dynamic Programming": "2-D DP",
};

const PROBLEM = /\{problem:"((?:[^"\\]|\\.)*)"[^{}]*?\}/g;

function field(object: string, key: string): string | null {
  const match = new RegExp(`[,{]${key}:"((?:[^"\\\\]|\\\\.)*)"`).exec(object);
  return match ? unquote(match[1] ?? "") : null;
}

function unquote(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return raw;
  }
}

const slug = (link: string) => link.replace(/\/+$/, "");

/**
 * The problems in NeetCode's app bundle (`main.<hash>.js`). Only those with a NeetCode page
 * (`ncLink`); a `code` like "0001-two-sum" gives the LeetCode number. Read as data, never run.
 */
export function parseNeetcodeBundle(source: string): ProblemTable {
  const topics: string[] = [];
  const rows: ProblemRow[] = [];
  const seen = new Set<string>();
  for (const match of source.matchAll(PROBLEM)) {
    const object = match[0];
    const name = unquote(match[1] ?? "").trim();
    const nc = field(object, "ncLink");
    const lc = field(object, "link");
    const pattern = field(object, "pattern");
    const difficulty = field(object, "difficulty");
    if (!name || !nc || !lc || !pattern) continue;
    if (difficulty !== "Easy" && difficulty !== "Medium" && difficulty !== "Hard") continue;
    const ncSlug = slug(nc);
    if (seen.has(ncSlug)) continue;
    seen.add(ncSlug);
    const topic = TOPIC_NAMES[pattern] ?? pattern;
    if (!topics.includes(topic)) topics.push(topic);
    const code = /^(\d+)-/.exec(field(object, "code") ?? "");
    const lcSlug = slug(lc);
    rows.push([
      ncSlug,
      lcSlug === ncSlug ? "" : lcSlug,
      code ? Number.parseInt(code[1] ?? "", 10) : null,
      name,
      difficulty[0] as "E" | "M" | "H",
      topics.indexOf(topic),
    ]);
  }
  return { topics, rows };
}
