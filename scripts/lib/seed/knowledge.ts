/**
 * Templates and Patterns for the seasoned test personas (the demo's own
 * library is still hand-written in supabase/demo-seed.sql). Each persona picks
 * names from this catalog; links to Problems are generated from whatever
 * Problems that persona actually logged. See docs/adr/0010.
 */

export type TemplateSpec = {
  name: string;
  topic: string;
  signals: string[];
  dataStructures: string[];
  time: string;
  space: string;
  variations: string[];
  pitfalls: string[];
  example: { title: string; code: string[] };
  /** Problems (by name) this template solves; linked when the persona logged them. */
  problems: string[];
};

export type PatternSpec = {
  title: string;
  section: string;
  topic: string;
  rule: string;
  why: string;
  example: string;
  trap: string;
  /** Templates (by name) this pattern points at; linked when the persona has them. */
  templates: string[];
  problems: string[];
};

export type KnowledgeSelection = { templates: string[]; patterns: string[] };

export const TEMPLATES: TemplateSpec[] = [
  {
    name: "Sliding Window (variable size)",
    topic: "Sliding Window",
    signals: [
      '"longest / shortest subarray or substring such that …"',
      "A contiguous range with a constraint that can be checked incrementally",
      "Array or string, all-positive numbers",
    ],
    dataStructures: [
      "Two indices `left`, `right`",
      "Hash map or counter for what is inside the window",
    ],
    time: "O(n): each index moves right at most once.",
    space: "O(k) for the window contents.",
    variations: [
      "Fixed size: shrink exactly when the window is longer than k",
      '"At most K distinct": shrink while distinct > K',
      "Minimum window: shrink while valid, record the best",
    ],
    pitfalls: [
      "Update the answer **after** shrinking (longest) or **while valid** (shortest)",
      "Negative numbers break the monotonic shrink logic",
    ],
    example: {
      title: "Longest substring without repeating characters",
      code: [
        "def longest_unique(s):",
        "    seen, left, best = {}, 0, 0",
        "    for right, ch in enumerate(s):",
        "        if ch in seen and seen[ch] >= left:",
        "            left = seen[ch] + 1          # shrink past the repeat",
        "        seen[ch] = right",
        "        best = max(best, right - left + 1)",
        "    return best",
      ],
    },
    problems: [
      "Longest Substring Without Repeating Characters",
      "Minimum Window Substring",
      "Best Time to Buy and Sell Stock",
      "Longest Repeating Character Replacement",
    ],
  },
  {
    name: "Two Pointers (opposite ends)",
    topic: "Two Pointers",
    signals: [
      "Sorted array, pair or triple with a target",
      '"Palindrome", "container", "squares of a sorted array"',
      "In-place compaction",
    ],
    dataStructures: ["Array or string, two indices"],
    time: "O(n) after an optional O(n log n) sort.",
    space: "O(1) extra.",
    variations: [
      "Same direction (slow/fast) for dedupe and partitions",
      "Fix one element, run two pointers on the rest (3Sum)",
    ],
    pitfalls: [
      "Skip duplicates after using a value",
      "Decide which pointer moves from a proof, not a guess",
    ],
    example: {
      title: "3Sum",
      code: [
        "def three_sum(nums):",
        "    nums.sort()",
        "    out = []",
        "    for i, a in enumerate(nums):",
        "        if i and a == nums[i - 1]:",
        "            continue                     # skip duplicate anchors",
        "        lo, hi = i + 1, len(nums) - 1",
        "        while lo < hi:",
        "            total = a + nums[lo] + nums[hi]",
        "            if total < 0:",
        "                lo += 1",
        "            elif total > 0:",
        "                hi -= 1",
        "            else:",
        "                out.append([a, nums[lo], nums[hi]])",
        "                lo += 1",
        "                while lo < hi and nums[lo] == nums[lo - 1]:",
        "                    lo += 1",
        "    return out",
      ],
    },
    problems: [
      "3Sum",
      "Valid Palindrome",
      "Container With Most Water",
      "Two Sum II - Input Array Is Sorted",
    ],
  },
  {
    name: "Binary Search (on the answer)",
    topic: "Binary Search",
    signals: [
      '"Minimum X such that …" with a monotonic yes/no check',
      "Sorted or rotated sorted input",
      'n up to 10^9 or "minimise the maximum"',
    ],
    dataStructures: ["Integers `lo`, `hi`; a feasibility function"],
    time: "O(log range × cost of the check).",
    space: "O(1).",
    variations: [
      "Classic index search in a sorted array",
      "Rotated array: compare mid with the right end",
      "Search a 2D matrix as one flattened list",
    ],
    pitfalls: [
      "Off-by-one in `lo`/`hi` updates: pick a loop invariant first",
      "`mid = lo + (hi - lo) // 2` is safe in other languages",
    ],
    example: {
      title: "Koko eating bananas",
      code: [
        "def min_speed(piles, hours):",
        "    lo, hi = 1, max(piles)",
        "    while lo < hi:",
        "        mid = (lo + hi) // 2",
        "        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower",
        "            hi = mid",
        "        else:",
        "            lo = mid + 1",
        "    return lo",
      ],
    },
    problems: [
      "Binary Search",
      "Koko Eating Bananas",
      "Search a 2D Matrix",
      "Find Minimum in Rotated Sorted Array",
    ],
  },
  {
    name: "Tree BFS (level-order)",
    topic: "Trees",
    signals: [
      '"Level by level", "right side view", "shortest path in an unweighted tree"',
      "Anything asking for the depth or width of a level",
    ],
    dataStructures: ["Queue (`collections.deque`)"],
    time: "O(n): every node is enqueued once.",
    space: "O(w), the widest level.",
    variations: [
      "Zig-zag: reverse every other level",
      "Multi-source BFS on grids (rotting oranges)",
    ],
    pitfalls: ["Snapshot `len(queue)` before the level loop", "`list.pop(0)` is O(n): use a deque"],
    example: {
      title: "Level by level",
      code: [
        "from collections import deque",
        "",
        "def level_order(root):",
        "    if not root:",
        "        return []",
        "    out, queue = [], deque([root])",
        "    while queue:",
        "        level = []",
        "        for _ in range(len(queue)):      # snapshot the level size",
        "            node = queue.popleft()",
        "            level.append(node.val)",
        "            if node.left:",
        "                queue.append(node.left)",
        "            if node.right:",
        "                queue.append(node.right)",
        "        out.append(level)",
        "    return out",
      ],
    },
    problems: [
      "Binary Tree Level Order Traversal",
      "Binary Tree Right Side View",
      "Number of Islands",
    ],
  },
  {
    name: "Intervals (sort, then sweep)",
    topic: "Intervals",
    signals: [
      '"Merge", "insert", "overlap", "meeting rooms", "calendar"',
      "Ranges of time or numbers given as `[start, end]` pairs",
    ],
    dataStructures: [
      "The list itself, sorted by start",
      'Min-heap of end times for "how many at once"',
    ],
    time: "O(n log n), dominated by the sort.",
    space: "O(n) for the output.",
    variations: [
      "Merge: extend the last interval while the next one starts before it ends",
      "Meeting Rooms II: heap of end times, or sort starts and ends separately",
    ],
    pitfalls: [
      "Sort by **start**, then compare with the previous **end**",
      "Touching intervals (`[1,2]`, `[2,3]`): decide whether they overlap",
    ],
    example: {
      title: "Merge intervals",
      code: [
        "def merge(intervals):",
        "    intervals.sort(key=lambda iv: iv[0])",
        "    out = []",
        "    for start, end in intervals:",
        "        if out and start <= out[-1][1]:      # overlaps the last one",
        "            out[-1][1] = max(out[-1][1], end)",
        "        else:",
        "            out.append([start, end])",
        "    return out",
      ],
    },
    problems: ["Merge Intervals", "Meeting Rooms", "Insert Interval"],
  },
  {
    name: "Monotonic Stack",
    topic: "Stack",
    signals: [
      '"Next greater / warmer / smaller element"',
      "For each element, the nearest element on one side that beats it",
      "Histogram and skyline style questions",
    ],
    dataStructures: ["A list used as a stack, holding indices"],
    time: "O(n): every index is pushed and popped once.",
    space: "O(n) for the stack.",
    variations: [
      "Decreasing stack for next greater; increasing for next smaller",
      "Sentinel at the end to flush the stack (Largest Rectangle in Histogram)",
    ],
    pitfalls: [
      "Store indices, not values, whenever the answer needs a distance",
      "Decide whether equal values pop or stay",
    ],
    example: {
      title: "Daily temperatures",
      code: [
        "def daily_temperatures(temps):",
        "    out = [0] * len(temps)",
        "    stack = []                           # indices, temperatures decreasing",
        "    for i, t in enumerate(temps):",
        "        while stack and temps[stack[-1]] < t:",
        "            j = stack.pop()",
        "            out[j] = i - j               # days until a warmer one",
        "        stack.append(i)",
        "    return out",
      ],
    },
    problems: ["Daily Temperatures", "Car Fleet", "Largest Rectangle in Histogram"],
  },
  {
    name: "Fast and Slow Pointers",
    topic: "Linked List",
    signals: [
      '"Cycle", "middle of the list", "nth from the end"',
      "A linked list or a sequence that revisits itself",
      "The brute force stores visited nodes in a set",
    ],
    dataStructures: ["Two node references `slow` and `fast`"],
    time: "O(n).",
    space: "O(1) extra.",
    variations: [
      "Middle: fast moves two, slow moves one",
      "Nth from the end: advance one pointer n steps first",
      "Cycle start: reset one pointer to the head after they meet",
    ],
    pitfalls: [
      "Check `fast and fast.next` before moving two steps",
      "A dummy head node removes the special case for deleting the first node",
    ],
    example: {
      title: "Linked list cycle",
      code: [
        "def has_cycle(head):",
        "    slow = fast = head",
        "    while fast and fast.next:",
        "        slow = slow.next",
        "        fast = fast.next.next",
        "        if slow is fast:",
        "            return True",
        "    return False",
      ],
    },
    problems: [
      "Linked List Cycle",
      "Remove Nth Node From End of List",
      "Find the Duplicate Number",
    ],
  },
  {
    name: "Top K with a Heap",
    topic: "Heap / Prio Queue",
    signals: [
      '"K largest / smallest / most frequent / closest"',
      "A stream where you only need the best few",
      "Sorting everything is O(n log n) and k is small",
    ],
    dataStructures: ["`heapq` (a min-heap) of size k", "Counter for frequencies"],
    time: "O(n log k).",
    space: "O(k).",
    variations: [
      "Keep a min-heap of size k for the k largest",
      "Negate values for a max-heap in Python",
      "Bucket sort by frequency when counts are bounded by n",
    ],
    pitfalls: [
      "`heapq` is a min-heap: the top is the smallest, not the largest",
      "Push tuples `(priority, item)`; ties compare the second element",
    ],
    example: {
      title: "Kth largest element",
      code: [
        "import heapq",
        "",
        "def kth_largest(nums, k):",
        "    heap = []                            # min-heap holding the k largest so far",
        "    for x in nums:",
        "        heapq.heappush(heap, x)",
        "        if len(heap) > k:",
        "            heapq.heappop(heap)",
        "    return heap[0]",
      ],
    },
    problems: [
      "Kth Largest Element in an Array",
      "K Closest Points to Origin",
      "Top K Frequent Elements",
      "Last Stone Weight",
    ],
  },
  {
    name: "DFS on a Tree or Grid",
    topic: "Graphs",
    signals: [
      '"Connected region", "number of islands", "flood fill"',
      "A grid where neighbours are the four directions",
      "A tree question answered from the answers of the children",
    ],
    dataStructures: ["Recursion, or an explicit stack", "A `seen` set, or overwrite the cell"],
    time: "O(rows × cols) or O(n).",
    space: "O(depth) for the recursion.",
    variations: [
      "Count regions: start a DFS at every unvisited land cell",
      "Return a value up the tree (max depth, diameter)",
    ],
    pitfalls: [
      "Mark a cell visited when you add it, not when you pop it",
      "Deep recursion hits Python's limit on large grids: use a stack",
    ],
    example: {
      title: "Number of islands",
      code: [
        "def num_islands(grid):",
        "    rows, cols = len(grid), len(grid[0])",
        "",
        "    def sink(r, c):",
        "        if not (0 <= r < rows and 0 <= c < cols) or grid[r][c] != '1':",
        "            return",
        "        grid[r][c] = '0'                 # mark visited on discovery",
        "        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):",
        "            sink(r + dr, c + dc)",
        "",
        "    count = 0",
        "    for r in range(rows):",
        "        for c in range(cols):",
        "            if grid[r][c] == '1':",
        "                count += 1",
        "                sink(r, c)",
        "    return count",
      ],
    },
    problems: [
      "Number of Islands",
      "Max Area of Island",
      "Maximum Depth of Binary Tree",
      "Invert Binary Tree",
    ],
  },
  {
    name: "Backtracking (choose, explore, undo)",
    topic: "Backtracking",
    signals: [
      '"All subsets / permutations / combinations"',
      "Build an answer one decision at a time and prune dead ends",
      "n is small (up to about 20)",
    ],
    dataStructures: ["A `path` list that grows and shrinks", "A result list"],
    time: "O(2^n) or O(n!) in the worst case.",
    space: "O(n) for the path and the recursion.",
    variations: [
      "Subsets: include or skip each element",
      "Combination sum: pass the start index so order does not matter",
      "Permutations: track which elements are used",
    ],
    pitfalls: [
      "Append a **copy** of the path (`path[:]`), not the path itself",
      "Always undo the choice after the recursive call",
    ],
    example: {
      title: "Subsets",
      code: [
        "def subsets(nums):",
        "    out, path = [], []",
        "",
        "    def go(i):",
        "        if i == len(nums):",
        "            out.append(path[:])          # copy, the path keeps changing",
        "            return",
        "        path.append(nums[i])             # choose",
        "        go(i + 1)",
        "        path.pop()                       # undo",
        "        go(i + 1)                        # skip",
        "",
        "    go(0)",
        "    return out",
      ],
    },
    problems: ["Subsets", "Combination Sum", "Permutations"],
  },
  {
    name: "1-D DP (two states)",
    topic: "1-D DP",
    signals: [
      '"Maximum / minimum / number of ways" with overlapping subproblems',
      "The answer at i depends only on a few earlier answers",
      "A recursive brute force that repeats the same calls",
    ],
    dataStructures: ["Two variables, or an array `dp` of length n + 1"],
    time: "O(n) or O(n × amount) for coin-like problems.",
    space: "O(1) with two variables, O(n) with a table.",
    variations: [
      "Fibonacci style: `dp[i] = dp[i-1] + dp[i-2]` (Climbing Stairs)",
      "Take or skip: `dp[i] = max(dp[i-1], dp[i-2] + x)` (House Robber)",
      "Unbounded choices over amounts (Coin Change)",
    ],
    pitfalls: [
      "Write the array version first; compress only once it passes",
      "Initialise with infinity for minimums, not zero",
    ],
    example: {
      title: "House Robber",
      code: [
        "def rob(nums):",
        "    take, skip = 0, 0                    # best with / without the previous house",
        "    for x in nums:",
        "        take, skip = skip + x, max(take, skip)",
        "    return max(take, skip)",
      ],
    },
    problems: ["House Robber", "Climbing Stairs", "Coin Change", "Longest Increasing Subsequence"],
  },
];

export const PATTERNS: PatternSpec[] = [
  {
    title: "Sorted input hints at two pointers or binary search",
    section: "Choosing a technique",
    topic: "Two Pointers",
    rule: "If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.",
    why: "Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.",
    example:
      "3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.",
    trap: "Sorting destroys original indices (Two Sum asks for indices): use a hash map there.",
    templates: ["Two Pointers (opposite ends)", "Binary Search (on the answer)"],
    problems: ["3Sum", "Two Sum II - Input Array Is Sorted", "Valid Palindrome"],
  },
  {
    title: "Longest vs shortest window: where the update goes",
    section: "Sliding window",
    topic: "Sliding Window",
    rule: "Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.",
    why: 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.',
    example:
      "Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).",
    trap: "Updating in the wrong place gives answers that are off by one element and pass the samples.",
    templates: ["Sliding Window (variable size)"],
    problems: ["Minimum Window Substring", "Longest Substring Without Repeating Characters"],
  },
  {
    title: "Binary search on the answer",
    section: "Binary search",
    topic: "Binary Search",
    rule: "If you can write `feasible(x)` that is monotonic in x, binary search the smallest (or largest) x that works.",
    why: "The search space is the answer range, not the input array.",
    example: "Koko Eating Bananas: feasible(speed) = total hours <= h.",
    trap: "A non-monotonic check silently returns a wrong answer; test it on both ends first.",
    templates: ["Binary Search (on the answer)"],
    problems: ["Koko Eating Bananas"],
  },
  {
    title: "Monotonic stack: pop while the new value beats the top",
    section: "Stack",
    topic: "Stack",
    rule: "Keep a stack of candidates in sorted order; each new element pops everything it dominates and resolves them.",
    why: "Each index is pushed and popped once, so the whole scan is O(n) even though there is a loop inside the loop.",
    example:
      "Daily Temperatures: store indices, pop while today is warmer, answer = today - popped index.",
    trap: "Store indices, not values, whenever the answer needs a distance.",
    templates: ["Monotonic Stack"],
    problems: ["Daily Temperatures"],
  },
  {
    title: "Matrix or graph traversal: mark visited when you push",
    section: "Graphs",
    topic: "Graphs",
    rule: "Mark a cell visited when it is added to the stack or queue, not when it is popped.",
    why: "Otherwise the same cell is queued many times and BFS becomes exponential in the worst case.",
    example: "Number of Islands: overwrite the cell with a sentinel as soon as it is discovered.",
    trap: "Mutating the input is fine in interviews if you say so; otherwise keep a `seen` set.",
    templates: ["DFS on a Tree or Grid", "Tree BFS (level-order)"],
    problems: ["Number of Islands"],
  },
  {
    title: "Two states beat a full table in 1-D DP",
    section: "1-D DP",
    topic: "1-D DP",
    rule: "If dp[i] only needs dp[i-1] and dp[i-2], keep two variables instead of an array.",
    why: "Space drops from O(n) to O(1) and the recurrence stays readable.",
    example: "House Robber, Climbing Stairs.",
    trap: "Write the array version first; compress only once it passes.",
    templates: ["1-D DP (two states)"],
    problems: ["House Robber", "Climbing Stairs"],
  },
  {
    title: "Overlap questions start with a sort by start time",
    section: "Choosing a technique",
    topic: "Intervals",
    rule: "For anything about overlapping ranges, sort by start first; then one sweep comparing each start with the previous end is enough.",
    why: "Once sorted, overlaps can only happen between neighbours, so no pair needs to be compared twice.",
    example: "Merge Intervals, Meeting Rooms.",
    trap: "Sorting by end time is a different (greedy) problem: check what the question maximises.",
    templates: ["Intervals (sort, then sweep)"],
    problems: ["Merge Intervals"],
  },
  {
    title: "Slow and fast pointers find what a set would remember",
    section: "Linked list",
    topic: "Linked List",
    rule: "When you would store visited nodes to detect a repeat, move two pointers at different speeds instead.",
    why: "If there is a cycle the fast pointer laps the slow one, so no memory is needed.",
    example: "Linked List Cycle, and the middle of a list in one pass.",
    trap: "Guard `fast.next` before `fast.next.next`, or the last node raises.",
    templates: ["Fast and Slow Pointers"],
    problems: ["Linked List Cycle"],
  },
  {
    title: "Top K: keep a heap of size k, not a sorted copy",
    section: "Heap",
    topic: "Heap / Prio Queue",
    rule: "When only the best k matter, keep a min-heap of size k and evict the smallest when it grows past k.",
    why: "Each push or pop costs O(log k), so n items cost O(n log k) instead of sorting all of them.",
    example: "Kth Largest Element in an Array: the heap root is the answer.",
    trap: "A min-heap keeps the k LARGEST; reaching for a max-heap here is the usual mistake.",
    templates: ["Top K with a Heap"],
    problems: ["Kth Largest Element in an Array", "Top K Frequent Elements"],
  },
  {
    title: "Backtracking: the path is shared, so copy it when you record",
    section: "Backtracking",
    topic: "Backtracking",
    rule: "Choose, recurse, undo. Record `path[:]`, never `path`.",
    why: "The same list is mutated through the whole search; storing a reference stores the final, empty state.",
    example: "Subsets, Permutations, Combination Sum.",
    trap: "Forgetting to undo the choice makes later branches inherit it.",
    templates: ["Backtracking (choose, explore, undo)"],
    problems: ["Subsets", "Permutations"],
  },
];

/** Problems linked to the default Hash Map Template (see migration 20261202000000). */
export const HASH_MAP_PROBLEMS = [
  "Two Sum",
  "Group Anagrams",
  "Contains Duplicate",
  "Valid Anagram",
  "Top K Frequent Elements",
  "Longest Consecutive Sequence",
];

export type KnowledgeLink = { a: [kind: string, name: string]; b: [kind: string, name: string] };

/**
 * The links of a persona's extra knowledge: template to its Topic, pattern to
 * its Topic and Templates, and both to the Problems the persona logged.
 */
export function knowledgeLinks(
  selection: KnowledgeSelection,
  problemNames: string[],
): KnowledgeLink[] {
  const logged = new Set(problemNames);
  const templates = TEMPLATES.filter((t) => selection.templates.includes(t.name));
  const patterns = PATTERNS.filter((p) => selection.patterns.includes(p.title));
  const links: KnowledgeLink[] = [];
  for (const t of templates) {
    links.push({ a: ["template", t.name], b: ["topic", t.topic] });
    for (const name of t.problems.filter((n) => logged.has(n)))
      links.push({ a: ["problem", name], b: ["template", t.name] });
  }
  for (const p of patterns) {
    links.push({ a: ["pattern", p.title], b: ["topic", p.topic] });
    for (const name of p.templates.filter((n) => selection.templates.includes(n)))
      links.push({ a: ["pattern", p.title], b: ["template", name] });
    for (const name of p.problems.filter((n) => logged.has(n)))
      links.push({ a: ["pattern", p.title], b: ["problem", name] });
  }
  for (const name of HASH_MAP_PROBLEMS.filter((n) => logged.has(n)))
    links.push({ a: ["problem", name], b: ["template", "Hash Map"] });
  return links;
}
