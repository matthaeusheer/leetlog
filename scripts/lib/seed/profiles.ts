/**
 * The practice logs behind the demo and the local test personas.
 *
 * Demo persona: a data-minded product manager who started LeetCode about five
 * months ago, had an intense phase, went quiet for a while, and is back on a
 * streak. Problems are mostly NeetCode 150, plus a few of their own.
 */
import type { Difficulty } from "../../../src/lib/enums";
import type { Phase, ProblemSpec, Profile } from "./generate";
import { type KnowledgeSelection, PATTERNS, TEMPLATES } from "./knowledge";

const lc = (number: number, extra: Omit<ProblemSpec, "number" | "custom"> = {}): ProblemSpec => ({
  number,
  ...extra,
});
const own = (
  name: string,
  topic: string,
  difficulty: Difficulty,
  extra: Omit<ProblemSpec, "number" | "custom"> = {},
): ProblemSpec => ({ custom: { name, topic, difficulty }, ...extra });

export const DEMO_PROFILE: Profile = {
  seed: "leetlog-demo-v1",
  submissions: 12,
  phases: [
    // An active phase about four months ago: fundamentals, easy and medium.
    {
      from: 142,
      to: 108,
      activeDays: 17,
      skill: 0.35,
      problems: [
        lc(217),
        lc(242),
        lc(1, {
          note: "Brute force first. The jump is **one pass with a hash map**: store `value -> index`, look up `target - x`.",
        }),
        lc(125),
        own("Dedupe leads by email and domain", "Arrays & Hashing", "Easy", {
          note: "Same as Contains Duplicate, but the key is a normalised email. Lowercase and strip `+tags` first.",
        }),
        lc(49, {
          note: "Key idea: a canonical key per group. Sorted string works, a 26-count tuple is O(n·k).",
        }),
        lc(347, { note: "Bucket sort by frequency beats a heap here: O(n)." }),
        lc(167),
        lc(121),
        lc(20),
        lc(3),
        lc(15, {
          note: "Sort, fix one number, then **two pointers** on the rest. Skip duplicates at all three positions.",
        }),
        lc(11),
        lc(155, { note: "Store `(value, current_min)` pairs so the minimum survives pops." }),
        lc(704),
        lc(424),
        lc(238),
        lc(76, {
          outcome: "stuck",
          note: "Too many moving parts: need counts, a `formed` counter and a clean shrink loop.",
        }),
        lc(739, { note: "Monotonic decreasing stack of indices; pop while today is warmer." }),
        lc(74, {
          note: "Treat the matrix as one sorted list: `row = mid // cols`, `col = mid % cols`.",
        }),
        lc(875, {
          note: "Binary search **on the answer** (eating speed), with a feasibility check.",
        }),
        lc(153, {
          note: "Compare mid with the right end, not the left, to decide which half is sorted.",
        }),
        lc(128, {
          note: "Only start counting from numbers with no predecessor in the set. That makes it O(n).",
        }),
        own("Rank churn reasons by frequency", "Arrays & Hashing", "Medium"),
      ],
    },
    // A quiet stretch: a launch at work ate the evenings.
    {
      from: 100,
      to: 50,
      activeDays: 3,
      skill: 0.5,
      problems: [
        lc(206),
        lc(141, { note: "Floyd: slow and fast pointers meet inside the cycle." }),
        lc(21),
      ],
    },
    // The recent block: trees, graphs and DP, with a healthy Easy/Medium/Hard mix.
    {
      from: 44,
      to: 0,
      activeDays: 24,
      mustInclude: [0, 1, 2, 3, 5],
      skill: 0.6,
      problems: [
        lc(226),
        lc(104, { note: "No helper needed: the given signature already fits the recursion." }),
        lc(102, {
          note: "BFS with a queue; snapshot `len(queue)` at the start of each level.",
        }),
        lc(98, {
          note: "Checking only the parent is wrong. Pass **(low, high)** bounds down.",
        }),
        lc(543),
        lc(110),
        lc(199),
        own("Top 5 features by weekly active users", "Heap / Prio Queue", "Easy", {
          note: "Min-heap of size 5 instead of sorting every feature. `heapq.nlargest` is the same idea.",
        }),
        lc(703),
        lc(215, { note: "Min-heap of size k: the root is the answer." }),
        lc(973),
        lc(78, {
          note: "Choose / skip recursion, or iterate and append each element to every existing subset.",
        }),
        lc(46),
        own("Rate limiter for the invite API", "Sliding Window", "Medium", {
          note: "Fixed window lets a burst through at the boundary. A sliding window of timestamps (deque) fixes it.",
        }),
        lc(200, { note: "DFS flood-fill; mark visited by overwriting the cell." }),
        lc(994),
        lc(207),
        lc(417, { outcome: "untried" }),
        lc(127, { outcome: "untried" }),
        own("Resolve feature-flag dependencies", "Graphs", "Medium", {
          note: "Course Schedule in disguise: flags are nodes, 'requires' are edges. Cycle means a bad config.",
        }),
        lc(70),
        lc(198, {
          note: "State: best up to i-1 and i-2. `dp[i] = max(dp[i-1], dp[i-2] + x)`.",
        }),
        lc(322, { note: "Bottom-up over amounts; initialise with infinity, not zero." }),
        lc(300, { outcome: "stuck" }),
        lc(252),
        lc(56),
        own("Merge overlapping experiment windows", "Intervals", "Medium", {
          note: "Merge Intervals again. Sort by start, then extend the last window while they overlap.",
        }),
        lc(53),
        lc(55),
        own("Cohort retention in a rolling 7-day window", "Sliding Window", "Medium"),
        own("Longest daily activity streak", "Arrays & Hashing", "Easy", {
          note: "Longest Consecutive Sequence with dates: only start counting at a day with no predecessor.",
        }),
        lc(23),
        lc(295, { outcome: "stuck" }),
        lc(124, {
          outcome: "stuck",
          note: "Record uses both sides (a path may bend here); return uses one side. I keep mixing them up.",
        }),
      ],
    },
  ],
  // Only two Attempts have a redo date.
  redos: [
    { problem: "Binary Tree Maximum Path Sum", in: 0 },
    { problem: "Coin Change", in: 4 },
  ],
};

const phase = (
  from: number,
  to: number,
  activeDays: number,
  skill: number,
  problems: ProblemSpec[],
  mustInclude?: number[],
): Phase => ({ from, to, activeDays, skill, problems, mustInclude });

export type Persona = {
  id: string;
  email: string;
  name: string;
  plan: "free" | "pro" | "lifetime";
  /**
   * The Display Name seeded on the profile. Absent: the account keeps the default
   * (the email's local part), so both cases are on the sign-in form.
   */
  displayName?: string;
  /** Absent for Emil Empty and Newton New: no generated Problems. */
  profile?: Profile;
  /** Extra Templates and Patterns from the catalog (the defaults are always there). */
  knowledge?: KnowledgeSelection;
};

// Template and Pattern names from ./knowledge.ts (a test checks they all exist).
const SLIDING = "Sliding Window (variable size)";
const TWO_PTR = "Two Pointers (opposite ends)";
const BIN_SEARCH = "Binary Search (on the answer)";
const BFS = "Tree BFS (level-order)";
const INTERVALS = "Intervals (sort, then sweep)";
const MONO = "Monotonic Stack";
const SORTED_HINT = "Sorted input hints at two pointers or binary search";
const WINDOW_UPDATE = "Longest vs shortest window: where the update goes";
const BIN_ANSWER = "Binary search on the answer";
const MONO_POP = "Monotonic stack: pop while the new value beats the top";

export const PERSONAS: Persona[] = [
  {
    id: "d0000000-0000-4000-8000-000000000001",
    email: "fiona@leetlog.test",
    name: "Fiona Free",
    plan: "free",
    // Newer than the rest: one extra of each.
    knowledge: { templates: [TWO_PTR], patterns: [WINDOW_UPDATE] },
    profile: {
      seed: "persona-fiona",
      submissions: 6,
      phases: [
        phase(
          21,
          0,
          7,
          0.4,
          [
            lc(217),
            lc(1),
            lc(242),
            own("Check if two CSV columns hold the same values", "Arrays & Hashing", "Easy"),
            lc(125),
            lc(121),
            lc(20),
            lc(49),
            lc(3),
          ],
          [0, 2],
        ),
      ],
    },
  },
  {
    id: "d0000000-0000-4000-8000-000000000002",
    email: "frank@leetlog.test",
    name: "Frank Full",
    plan: "free",
    knowledge: {
      templates: [SLIDING, TWO_PTR, BIN_SEARCH],
      patterns: [
        SORTED_HINT,
        WINDOW_UPDATE,
        "Matrix or graph traversal: mark visited when you push",
      ],
    },
    // Exactly at the Free Problem limit (20).
    profile: {
      seed: "persona-frank",
      submissions: 8,
      phases: [
        phase(
          75,
          0,
          15,
          0.45,
          [
            lc(217),
            lc(242),
            lc(1),
            lc(49),
            lc(347),
            lc(125),
            lc(167),
            lc(15, { outcome: "stuck" }),
            lc(11),
            lc(121),
            lc(3),
            lc(20),
            lc(155),
            lc(704),
            lc(74),
            lc(206),
            own("Merge two sorted event logs", "Two Pointers", "Easy"),
            lc(226),
            lc(104),
            lc(200),
          ],
          [0, 1],
        ),
      ],
    },
  },
  {
    id: "d0000000-0000-4000-8000-000000000003",
    email: "peter@leetlog.test",
    name: "Peter Pro",
    displayName: "Peter",
    plan: "pro",
    knowledge: {
      templates: [SLIDING, TWO_PTR, BIN_SEARCH, BFS, INTERVALS, MONO, "Top K with a Heap"],
      patterns: [
        SORTED_HINT,
        WINDOW_UPDATE,
        BIN_ANSWER,
        MONO_POP,
        "Overlap questions start with a sort by start time",
        "Top K: keep a heap of size k, not a sorted copy",
      ],
    },
    profile: {
      // Picked by trying seeds: with this one his chart falls steadily for every difficulty
      // (a test checks it) and no day has more than three Attempts.
      seed: "persona-peter-3627",
      submissions: 10,
      phases: [
        // Warm-up, before the chart's 14 weeks: the basics.
        phase(160, 100, 7, 0.35, [
          lc(217),
          lc(242),
          lc(1),
          lc(49),
          lc(347),
          lc(125),
          lc(167),
          lc(238),
        ]),
        // Then steady practice with a Hard or two in every stretch, getting faster.
        phase(97, 66, 11, 0.4, [
          lc(121),
          lc(15),
          lc(42),
          lc(20),
          lc(11),
          lc(3),
          lc(155),
          lc(704),
          lc(84),
          lc(739),
        ]),
        phase(65, 33, 10, 0.5, [
          lc(206),
          lc(74),
          lc(239),
          lc(875),
          lc(21),
          lc(141),
          lc(23),
          own("LRU cache for API responses", "Linked List", "Medium"),
          lc(226),
          lc(102),
        ]),
        phase(
          32,
          0,
          12,
          0.65,
          [lc(104), lc(98), lc(124), lc(199), lc(215), lc(973), lc(200), lc(295), lc(207), lc(56)],
          [0, 1, 2],
        ),
      ],
      redos: [
        { problem: "Merge k Sorted Lists", in: -2 },
        { problem: "Course Schedule", in: 0 },
        { problem: "Trapping Rain Water", in: 3 },
      ],
      pace: { start: 1.7, end: 0.75 },
    },
  },
  {
    id: "d0000000-0000-4000-8000-000000000004",
    email: "lulu@leetlog.test",
    name: "Lulu Lifetime",
    displayName: "Lulu Lifetime",
    plan: "lifetime",
    // The whole catalog: the richest Graph of the personas.
    knowledge: { templates: TEMPLATES.map((t) => t.name), patterns: PATTERNS.map((p) => p.title) },
    profile: {
      seed: "persona-lulu",
      submissions: 10,
      phases: [
        phase(170, 120, 15, 0.4, [
          lc(217),
          lc(242),
          lc(1),
          lc(49),
          lc(347),
          lc(128),
          lc(125),
          lc(167),
          lc(15),
          lc(11),
          lc(121),
          lc(3),
          lc(424),
          lc(20),
          lc(155),
          lc(739),
          lc(704),
          lc(74),
          lc(875),
          lc(153),
        ]),
        phase(100, 60, 12, 0.55, [
          lc(206),
          lc(141),
          lc(143),
          lc(19),
          lc(146),
          lc(226),
          lc(104),
          lc(102),
          lc(98),
          lc(1448),
          lc(230),
          own("Retry queue with exponential backoff", "Heap / Prio Queue", "Medium"),
        ]),
        phase(
          35,
          0,
          16,
          0.65,
          [
            lc(215),
            lc(973),
            lc(78),
            lc(39),
            lc(46),
            lc(200),
            lc(695),
            lc(994),
            lc(207),
            lc(70),
            lc(198),
            lc(322),
            lc(300),
            lc(56),
            lc(124, { outcome: "stuck" }),
          ],
          [0, 1],
        ),
      ],
      redos: [
        { problem: "Number of Islands", in: -3 },
        { problem: "Longest Increasing Subsequence", in: 5 },
      ],
    },
  },
  {
    id: "d0000000-0000-4000-8000-000000000005",
    email: "larry@leetlog.test",
    name: "Larry Lapsed",
    displayName: "Larry Lapsed",
    plan: "free",
    knowledge: {
      templates: [SLIDING, TWO_PTR, BIN_SEARCH, MONO],
      patterns: [SORTED_HINT, WINDOW_UPDATE, BIN_ANSWER, MONO_POP],
    },
    // Was Pro, practised hard for a while, stopped, and lapsed: 31 Problems,
    // over the Free limit, nothing logged in the last two months.
    profile: {
      seed: "persona-larry",
      submissions: 6,
      phases: [
        phase(230, 170, 14, 0.4, [
          lc(217),
          lc(242),
          lc(1),
          lc(49),
          lc(347),
          lc(125),
          lc(167),
          lc(15),
          lc(11),
          lc(121),
          lc(3),
          lc(20),
          lc(155),
          lc(739),
          lc(704),
        ]),
        phase(150, 70, 12, 0.5, [
          lc(74),
          lc(875),
          lc(206),
          lc(141),
          lc(21),
          lc(226),
          lc(104),
          lc(102),
          lc(98),
          lc(199),
          lc(215),
          lc(78),
          own("Parse nested JSON paths", "Recursion", "Medium"),
          lc(200),
          lc(207),
          lc(76, { outcome: "stuck" }),
        ]),
      ],
      redos: [{ problem: "Validate Binary Search Tree", in: -40 }],
    },
  },
  {
    id: "d0000000-0000-4000-8000-000000000006",
    email: "emil@leetlog.test",
    name: "Emil Empty",
    plan: "free",
  },
  {
    // A brand-new account: exactly what the sign-up trigger creates (one Template,
    // one Pattern, no Problem), nothing deleted, nothing added.
    id: "d0000000-0000-4000-8000-000000000007",
    email: "newton@leetlog.test",
    name: "Newton New",
    displayName: "Newton New",
    plan: "free",
  },
];
