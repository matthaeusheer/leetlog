/** A realistic user's knowledge for the matcher's golden set: the 19 NeetCode Topics and more. */
import { TOPIC } from "./lexicon";
import type { MatchItem } from "./rank";

const topicIds: Record<string, string> = {};
export const topics: MatchItem[] = [...Object.values(TOPIC), "Python", "Complexity"].map((name) => {
  const id = `topic-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  topicIds[name] = id;
  return { kind: "topic", id, title: name };
});
export const topicRef = (name: string) => ({ id: topicIds[name], name });

const template = (id: string, title: string, topic: string, text: string): MatchItem => ({
  kind: "template",
  id,
  title,
  text,
  topics: [topicRef(topic)],
});

export const templates: MatchItem[] = [
  template(
    "tpl-tree-dfs",
    "Tree DFS (recursive)",
    TOPIC.trees,
    "Signals: answer per node from its subtrees; depth, diameter, validate.\n```python\ndef dfs(node):\n    if not node:\n        return 0\n    left = dfs(node.left)\n    right = dfs(node.right)\n    return 1 + max(left, right)\n```",
  ),
  template(
    "tpl-tree-bfs",
    "Tree BFS (level-order)",
    TOPIC.trees,
    "Signals: levels, nearest leaf, right side view. Data structures: deque.\n```python\nq = deque([root])\nwhile q:\n    for _ in range(len(q)):\n        node = q.popleft()\n```",
  ),
  template(
    "tpl-recursion",
    "Plain Recursion",
    TOPIC.recursion,
    "Signals: the problem is defined in terms of a smaller version of itself. Base case first, then the recursive call on a smaller input.",
  ),
  template(
    "tpl-memo",
    "Memoization",
    TOPIC.dp1,
    "Signals: the recursion repeats the same subproblems. Wrap the helper in @cache.\n```python\n@cache\ndef ways(i):\n    return ways(i - 1) + ways(i - 2)\n```",
  ),
  template(
    "tpl-window",
    "Sliding Window (variable size)",
    TOPIC.window,
    "Signals: longest or shortest contiguous substring or subarray under a constraint. Expand right, shrink left while invalid. Data structures: a counter of the window.",
  ),
  template(
    "tpl-two-pointers",
    "Two Pointers (opposite ends)",
    TOPIC.twoPointers,
    "Signals: sorted array, pairs that sum to a target, palindromes. Move the pointer on the smaller side.",
  ),
  template(
    "tpl-binary-search",
    "Binary Search",
    TOPIC.binarySearch,
    "Signals: sorted input, O(log n). lo, hi = 0, len(nums) - 1; mid = (lo + hi) // 2.",
  ),
  template(
    "tpl-bs-answer",
    "Binary Search on the Answer",
    TOPIC.binarySearch,
    "Signals: minimise the largest or maximise the smallest value; a feasible(x) check that is monotonic. Search the answer space, not the array.",
  ),
  template(
    "tpl-heap-topk",
    "Heap: Top K",
    TOPIC.heap,
    "Signals: k largest, k smallest, k closest. Keep a min heap of size k.\n```python\nheapq.heappush(h, x)\nif len(h) > k:\n    heapq.heappop(h)\n```",
  ),
  template(
    "tpl-hash-lookup",
    "Hash Map Lookup",
    TOPIC.arrays,
    "Signals: have I seen the complement before? Store value → index in a dict while scanning once.",
  ),
  template(
    "tpl-prefix",
    "Prefix Sum",
    TOPIC.arrays,
    "Signals: sums of ranges, subarray sum equals k. prefix[i + 1] = prefix[i] + nums[i]; count earlier prefixes in a hash map.",
  ),
  template(
    "tpl-mono-stack",
    "Monotonic Stack",
    TOPIC.stack,
    "Signals: next greater or next smaller element, spans. Pop while the top is smaller than the current value.",
  ),
  template(
    "tpl-fast-slow",
    "Fast & Slow Pointers",
    TOPIC.linkedList,
    "Signals: cycle in a linked list, middle node. slow = slow.next; fast = fast.next.next.",
  ),
  template(
    "tpl-backtracking",
    "Backtracking",
    TOPIC.backtracking,
    "Signals: all subsets, permutations, combinations. Choose, explore, unchoose.\n```python\ndef backtrack(path):\n    res.append(path[:])\n```",
  ),
  template(
    "tpl-grid",
    "Grid DFS / BFS",
    TOPIC.graphs,
    "Signals: islands, regions, flood fill on a matrix. Visit four directions, mark visited.",
  ),
  template(
    "tpl-topo",
    "Topological Sort (Kahn)",
    TOPIC.graphs,
    "Signals: tasks with prerequisites, an order of dependencies. Count indegree, start a queue with indegree 0.",
  ),
  template(
    "tpl-union-find",
    "Union-Find",
    TOPIC.graphs,
    "Signals: connected components, merging groups, an edge that closes a cycle. parent[], find with path compression, union by rank.",
  ),
  template(
    "tpl-dijkstra",
    "Dijkstra",
    TOPIC.advancedGraphs,
    "Signals: shortest path with non-negative edge weights. Pop the closest node from a heap of (dist, node).",
  ),
  template(
    "tpl-trie",
    "Trie",
    TOPIC.tries,
    "Signals: prefixes of many words, startsWith queries. Each node holds children and an end flag.",
  ),
  template(
    "tpl-intervals",
    "Merge Intervals",
    TOPIC.intervals,
    "Signals: overlapping ranges, meetings. Sort by start, extend the last merged end.",
  ),
  template(
    "tpl-bits",
    "Bit Tricks",
    TOPIC.bits,
    "Signals: XOR cancels pairs, n & (n - 1) drops the lowest set bit.",
  ),
  template(
    "tpl-dp-tab",
    "1-D DP (tabulation)",
    TOPIC.dp1,
    "Signals: the answer at i depends on a few earlier answers. dp = [0] * (n + 1), fill left to right.",
  ),
];

const pattern = (id: string, title: string, rule: string, topicNames: string[]): MatchItem => ({
  kind: "pattern",
  id,
  title,
  text: rule,
  topics: topicNames.map(topicRef),
});

export const patterns: MatchItem[] = [
  pattern(
    "pat-bottom-up",
    "Bottom-up forces post-order",
    "When the answer of a node needs its children's answers, compute the children first: post-order.",
    [TOPIC.trees, TOPIC.recursion],
  ),
  pattern(
    "pat-leaf-check",
    "Leaf check vs None base case",
    "Return at None for counts; check for a leaf when the answer is only defined at leaves (path sum).",
    [TOPIC.trees],
  ),
  pattern(
    "pat-bfs-levels",
    "BFS visit order is the same with or without the level loop",
    "The inner for loop over len(queue) only marks level boundaries.",
    [TOPIC.trees, TOPIC.graphs],
  ),
  pattern(
    "pat-window-shrink",
    "Shrink while invalid, record after",
    "In a variable sliding window, move left until the window is valid again, then update the best length.",
    [TOPIC.window],
  ),
  pattern(
    "pat-heap-size-k",
    "A min heap of size k keeps the k largest",
    "Push every value, pop when the heap grows past k; the root is the kth largest.",
    [TOPIC.heap],
  ),
  pattern(
    "pat-indegree",
    "Indegree zero first",
    "A node with no remaining prerequisites can be taken now; if some never reach zero there is a cycle.",
    [TOPIC.graphs],
  ),
  pattern(
    "pat-mono",
    "Pop while smaller: each element is pushed and popped once",
    "The stack stays decreasing; a popped element just found its next greater element.",
    [TOPIC.stack],
  ),
  pattern(
    "pat-dp-state",
    "Define the state before the recurrence",
    "Write what dp[i] means in one sentence, then the transition from smaller subproblems.",
    [TOPIC.dp1],
  ),
  pattern(
    "pat-nonlocal",
    "nonlocal vs mutation",
    "Rebinding a closure variable needs nonlocal; mutating a list does not. += rebinds.",
    ["Python"],
  ),
  pattern(
    "pat-dfs-vs-bfs-space",
    "DFS O(h) vs BFS O(w): shape decides",
    "A deep narrow tree favours BFS memory, a wide shallow one favours DFS.",
    ["Complexity", TOPIC.trees],
  ),
  pattern(
    "pat-sort-intervals",
    "Sort by start before merging",
    "Overlaps only touch neighbours once intervals are sorted by their start.",
    [TOPIC.intervals],
  ),
  pattern(
    "pat-xor",
    "XOR cancels pairs",
    "x ^ x = 0 and x ^ 0 = x: XOR everything and the unpaired number remains.",
    [TOPIC.bits],
  ),
];

const problem = (number: number, name: string, topic: string, text = ""): MatchItem => ({
  kind: "problem",
  id: `p-${number}`,
  title: name,
  number,
  text,
  topics: [topicRef(topic)],
});

export const problems: MatchItem[] = [
  problem(1, "Two Sum", TOPIC.arrays),
  problem(49, "Group Anagrams", TOPIC.arrays),
  problem(347, "Top K Frequent Elements", TOPIC.arrays),
  problem(238, "Product of Array Except Self", TOPIC.arrays),
  problem(560, "Subarray Sum Equals K", TOPIC.arrays),
  problem(125, "Valid Palindrome", TOPIC.twoPointers),
  problem(15, "3Sum", TOPIC.twoPointers),
  problem(11, "Container With Most Water", TOPIC.twoPointers),
  problem(3, "Longest Substring Without Repeating Characters", TOPIC.window),
  problem(424, "Longest Repeating Character Replacement", TOPIC.window),
  problem(76, "Minimum Window Substring", TOPIC.window),
  problem(20, "Valid Parentheses", TOPIC.stack),
  problem(739, "Daily Temperatures", TOPIC.stack),
  problem(84, "Largest Rectangle in Histogram", TOPIC.stack),
  problem(704, "Binary Search", TOPIC.binarySearch),
  problem(875, "Koko Eating Bananas", TOPIC.binarySearch),
  problem(33, "Search in Rotated Sorted Array", TOPIC.binarySearch),
  problem(206, "Reverse Linked List", TOPIC.linkedList),
  problem(141, "Linked List Cycle", TOPIC.linkedList),
  problem(146, "LRU Cache", TOPIC.linkedList),
  problem(226, "Invert Binary Tree", TOPIC.trees),
  problem(104, "Maximum Depth of Binary Tree", TOPIC.trees),
  problem(543, "Diameter of Binary Tree", TOPIC.trees),
  problem(102, "Binary Tree Level Order Traversal", TOPIC.trees),
  problem(98, "Validate Binary Search Tree", TOPIC.trees),
  problem(94, "Binary Tree Inorder Traversal", TOPIC.trees),
  problem(105, "Construct Binary Tree from Preorder and Inorder Traversal", TOPIC.trees),
  problem(208, "Implement Trie (Prefix Tree)", TOPIC.tries),
  problem(215, "Kth Largest Element in an Array", TOPIC.heap),
  problem(295, "Find Median from Data Stream", TOPIC.heap),
  problem(78, "Subsets", TOPIC.backtracking),
  problem(46, "Permutations", TOPIC.backtracking),
  problem(200, "Number of Islands", TOPIC.graphs),
  problem(207, "Course Schedule", TOPIC.graphs),
  problem(684, "Redundant Connection", TOPIC.graphs),
  problem(743, "Network Delay Time", TOPIC.advancedGraphs),
  problem(70, "Climbing Stairs", TOPIC.dp1),
  problem(322, "Coin Change", TOPIC.dp1),
  problem(1143, "Longest Common Subsequence", TOPIC.dp2),
  problem(53, "Maximum Subarray", TOPIC.greedy),
  problem(56, "Merge Intervals", TOPIC.intervals),
  problem(136, "Single Number", TOPIC.bits),
];

export const everything: MatchItem[] = [...topics, ...templates, ...patterns, ...problems];
