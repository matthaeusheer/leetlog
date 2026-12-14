/**
 * A stand-in for the Extension on local dev servers only (`NEXT_PUBLIC_DEV_LOGIN=true`,
 * `/import?dev-bridge=…`), so the Import page can be seen and captured without LeetCode.
 * Answers the page like the Extension would, from a realistic made-up history.
 *
 *   full: reads, then done · reading: stops halfway · signed-out: NeetCode asks to log in
 */
import type { Difficulty } from "@/lib/enums";
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import { FROM_EXTENSION, readPageMessage, type SiteProgress } from "@/lib/import/bridge";
import type { ImportHistory, ImportSubmission } from "@/lib/import/history";

export type DevBridgeMode = "full" | "reading" | "signed-out";

type Seed = [
  slug: string,
  number: number,
  name: string,
  difficulty: Difficulty,
  topic: string,
  site: ProblemSite,
  days: string[],
];

/** Days as `YYYY-MM-DD!` for a day that ended without an Accepted. */
const SEEDS: Seed[] = [
  [
    "contains-duplicate",
    217,
    "Contains Duplicate",
    "Easy",
    "Arrays & Hashing",
    "neetcode",
    ["2026-08-04", "2026-10-02"],
  ],
  [
    "group-anagrams",
    49,
    "Group Anagrams",
    "Medium",
    "Arrays & Hashing",
    "neetcode",
    ["2026-08-06!", "2026-08-09", "2026-11-18"],
  ],
  ["valid-palindrome", 125, "Valid Palindrome", "Easy", "Two Pointers", "neetcode", ["2026-08-12"]],
  [
    "longest-substring-without-repeating-characters",
    3,
    "Longest Substring Without Repeating Characters",
    "Medium",
    "Sliding Window",
    "neetcode",
    ["2026-08-20!", "2026-08-21"],
  ],
  ["valid-parentheses", 20, "Valid Parentheses", "Easy", "Stack", "neetcode", ["2026-08-25"]],
  ["binary-search", 704, "Binary Search", "Easy", "Binary Search", "neetcode", ["2026-09-02"]],
  [
    "reverse-linked-list",
    206,
    "Reverse Linked List",
    "Easy",
    "Linked List",
    "neetcode",
    ["2026-09-08"],
  ],
  ["invert-binary-tree", 226, "Invert Binary Tree", "Easy", "Trees", "neetcode", ["2026-09-15"]],
  ["clone-graph", 133, "Clone Graph", "Medium", "Graphs", "neetcode", ["2026-12-04"]],
  [
    "trapping-rain-water",
    42,
    "Trapping Rain Water",
    "Hard",
    "Two Pointers",
    "neetcode",
    ["2026-11-20!"],
  ],
  [
    "fibonacci-number",
    509,
    "Fibonacci Number",
    "Easy",
    "1-D DP",
    "leetcode",
    ["2019-10-24", "2026-11-03!", "2026-11-11"],
  ],
  ["climbing-stairs", 70, "Climbing Stairs", "Easy", "1-D DP", "leetcode", ["2026-11-12"]],
  [
    "group-anagrams",
    49,
    "Group Anagrams",
    "Medium",
    "Arrays & Hashing",
    "leetcode",
    ["2026-11-18"],
  ],
  [
    "merge-intervals",
    56,
    "Merge Intervals",
    "Medium",
    "Intervals",
    "leetcode",
    ["2026-10-14!", "2026-10-15"],
  ],
  ["word-search-ii", 212, "Word Search II", "Hard", "Tries", "leetcode", ["2026-11-27!"]],
];

function facts([slug, number, name, difficulty, topic, site]: Seed): ProblemFacts {
  const url =
    site === "leetcode"
      ? `https://leetcode.com/problems/${slug}/`
      : `https://neetcode.io/problems/${slug}`;
  return { site, slug, name, number, difficulty, topic, url };
}

let ids = 0;
function submission(
  seed: Seed,
  key: string,
  day: string,
  accepted: boolean,
  minute: number,
): ImportSubmission {
  ids++;
  const site = seed[5];
  const at = `${day}T19:${String(10 + minute).padStart(2, "0")}:00.000Z`;
  return {
    // Not crypto.randomUUID(): browsers offer it only on HTTPS and localhost, not the tailnet URL.
    id: `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`,
    submitted_at: at,
    site,
    external_id: site === "leetcode" ? String(1_400_000_000 + ids * 7919) : `${seed[0]}:${at}`,
    status: accepted ? "accepted" : "wrong_answer",
    language: "python3",
    code: "class Solution:\n    def solve(self, nums):\n        return nums\n",
    runtime_ms: accepted ? 40 + (ids % 30) : null,
    memory_kb: accepted ? 17_000 + (ids % 9) * 100 : null,
    runtime_percentile: null,
    memory_percentile: null,
    passed_tests: null,
    total_tests: null,
    failed_input: null,
    actual_output: null,
    expected_output: null,
    error_message: null,
    problem: key,
  };
}

function history(seeds: Seed[]): ImportHistory {
  const out: ImportHistory = { problems: [], submissions: [] };
  for (const seed of seeds) {
    const key = `${seed[5]}:${seed[0]}`;
    out.problems.push({ key, facts: facts(seed) });
    for (const raw of seed[6]) {
      const failed = raw.endsWith("!");
      const day = raw.replace("!", "");
      out.submissions.push(submission(seed, key, day, false, 0));
      if (!failed) out.submissions.push(submission(seed, key, day, true, 6));
    }
  }
  return out;
}

const post = (message: object) =>
  window.postMessage({ source: FROM_EXTENSION, ...message }, window.location.origin);

/** Answers the page's ping and start; returns the cleanup. */
export function installDevBridge(mode: DevBridgeMode): () => void {
  const timers: number[] = [];
  const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
  const onMessage = (event: MessageEvent) => {
    if (event.source !== window) return;
    const message = readPageMessage(event.data);
    if (message?.type === "ping") post({ type: "ready" });
    if (message?.type !== "start") return;
    const leetcode = SEEDS.filter((seed) => seed[5] === "leetcode");
    const neetcode = SEEDS.filter((seed) => seed[5] === "neetcode");
    const steps = mode === "reading" ? 2 : 4;
    for (let step = 1; step <= steps; step++) {
      later(step * 350, () => {
        const nc = neetcode.slice(0, Math.ceil((neetcode.length * step) / 4));
        const lc = step >= 2 ? leetcode : leetcode.slice(0, 2);
        const read = history([...lc, ...(mode === "signed-out" ? [] : nc)]);
        // What each site's reader has read so far: its own Submissions in this history.
        const count = (site: ProblemSite) => read.submissions.filter((s) => s.site === site).length;
        const sites: SiteProgress[] = [
          { site: "leetcode", state: step >= 2 ? "done" : "reading", read: count("leetcode") },
          mode === "signed-out"
            ? { site: "neetcode", state: "signed_out", read: 0 }
            : { site: "neetcode", state: step === 4 ? "done" : "reading", read: count("neetcode") },
        ];
        post({ type: "history", sites, history: read });
      });
    }
  };
  window.addEventListener("message", onMessage);
  return () => {
    window.removeEventListener("message", onMessage);
    for (const timer of timers) window.clearTimeout(timer);
  };
}
