import type { Difficulty } from "@/lib/enums";

export type CatalogProblem = {
  number: number;
  name: string;
  topic: string;
  difficulty: Difficulty;
};

// NeetCode 150, grouped by topic in NeetCode order. Format: "number|name|E/M/H".
const RAW: Record<string, string[]> = {
  "Arrays & Hashing": [
    "217|Contains Duplicate|E",
    "242|Valid Anagram|E",
    "1|Two Sum|E",
    "49|Group Anagrams|M",
    "347|Top K Frequent Elements|M",
    "271|Encode and Decode Strings|M",
    "238|Product of Array Except Self|M",
    "36|Valid Sudoku|M",
    "128|Longest Consecutive Sequence|M",
  ],
  "Two Pointers": [
    "125|Valid Palindrome|E",
    "167|Two Sum II - Input Array Is Sorted|M",
    "15|3Sum|M",
    "11|Container With Most Water|M",
    "42|Trapping Rain Water|H",
  ],
  "Sliding Window": [
    "121|Best Time to Buy and Sell Stock|E",
    "3|Longest Substring Without Repeating Characters|M",
    "424|Longest Repeating Character Replacement|M",
    "567|Permutation in String|M",
    "76|Minimum Window Substring|H",
    "239|Sliding Window Maximum|H",
  ],
  Stack: [
    "20|Valid Parentheses|E",
    "155|Min Stack|M",
    "150|Evaluate Reverse Polish Notation|M",
    "22|Generate Parentheses|M",
    "739|Daily Temperatures|M",
    "853|Car Fleet|M",
    "84|Largest Rectangle in Histogram|H",
  ],
  "Binary Search": [
    "704|Binary Search|E",
    "74|Search a 2D Matrix|M",
    "875|Koko Eating Bananas|M",
    "153|Find Minimum in Rotated Sorted Array|M",
    "33|Search in Rotated Sorted Array|M",
    "981|Time Based Key-Value Store|M",
    "4|Median of Two Sorted Arrays|H",
  ],
  "Linked List": [
    "206|Reverse Linked List|E",
    "21|Merge Two Sorted Lists|E",
    "143|Reorder List|M",
    "19|Remove Nth Node From End of List|M",
    "138|Copy List with Random Pointer|M",
    "2|Add Two Numbers|M",
    "141|Linked List Cycle|E",
    "287|Find the Duplicate Number|M",
    "146|LRU Cache|M",
    "23|Merge k Sorted Lists|H",
    "25|Reverse Nodes in k-Group|H",
  ],
  Trees: [
    "226|Invert Binary Tree|E",
    "104|Maximum Depth of Binary Tree|E",
    "543|Diameter of Binary Tree|E",
    "110|Balanced Binary Tree|E",
    "100|Same Tree|E",
    "572|Subtree of Another Tree|E",
    "235|Lowest Common Ancestor of a Binary Search Tree|M",
    "102|Binary Tree Level Order Traversal|M",
    "199|Binary Tree Right Side View|M",
    "1448|Count Good Nodes in Binary Tree|M",
    "98|Validate Binary Search Tree|M",
    "230|Kth Smallest Element in a BST|M",
    "105|Construct Binary Tree from Preorder and Inorder Traversal|M",
    "124|Binary Tree Maximum Path Sum|H",
    "297|Serialize and Deserialize Binary Tree|H",
  ],
  Tries: [
    "208|Implement Trie (Prefix Tree)|M",
    "211|Design Add and Search Words Data Structure|M",
    "212|Word Search II|H",
  ],
  "Heap / Prio Queue": [
    "703|Kth Largest Element in a Stream|E",
    "1046|Last Stone Weight|E",
    "973|K Closest Points to Origin|M",
    "215|Kth Largest Element in an Array|M",
    "621|Task Scheduler|M",
    "355|Design Twitter|M",
    "295|Find Median from Data Stream|H",
  ],
  Backtracking: [
    "78|Subsets|M",
    "39|Combination Sum|M",
    "46|Permutations|M",
    "90|Subsets II|M",
    "40|Combination Sum II|M",
    "79|Word Search|M",
    "131|Palindrome Partitioning|M",
    "17|Letter Combinations of a Phone Number|M",
    "51|N-Queens|H",
  ],
  Graphs: [
    "200|Number of Islands|M",
    "133|Clone Graph|M",
    "695|Max Area of Island|M",
    "417|Pacific Atlantic Water Flow|M",
    "130|Surrounded Regions|M",
    "994|Rotting Oranges|M",
    "286|Walls and Gates|M",
    "207|Course Schedule|M",
    "210|Course Schedule II|M",
    "684|Redundant Connection|M",
    "323|Number of Connected Components in an Undirected Graph|M",
    "261|Graph Valid Tree|M",
    "127|Word Ladder|H",
  ],
  "Advanced Graphs": [
    "332|Reconstruct Itinerary|H",
    "1584|Min Cost to Connect All Points|M",
    "743|Network Delay Time|M",
    "778|Swim in Rising Water|H",
    "269|Alien Dictionary|H",
    "787|Cheapest Flights Within K Stops|M",
  ],
  "1-D DP": [
    "70|Climbing Stairs|E",
    "746|Min Cost Climbing Stairs|E",
    "198|House Robber|M",
    "213|House Robber II|M",
    "5|Longest Palindromic Substring|M",
    "647|Palindromic Substrings|M",
    "91|Decode Ways|M",
    "322|Coin Change|M",
    "152|Maximum Product Subarray|M",
    "139|Word Break|M",
    "300|Longest Increasing Subsequence|M",
    "416|Partition Equal Subset Sum|M",
  ],
  "2-D DP": [
    "62|Unique Paths|M",
    "1143|Longest Common Subsequence|M",
    "309|Best Time to Buy and Sell Stock with Cooldown|M",
    "518|Coin Change II|M",
    "494|Target Sum|M",
    "97|Interleaving String|M",
    "329|Longest Increasing Path in a Matrix|H",
    "115|Distinct Subsequences|H",
    "72|Edit Distance|M",
    "312|Burst Balloons|H",
    "10|Regular Expression Matching|H",
  ],
  Greedy: [
    "53|Maximum Subarray|M",
    "55|Jump Game|M",
    "45|Jump Game II|M",
    "134|Gas Station|M",
    "846|Hand of Straights|M",
    "1899|Merge Triplets to Form Target Triplet|M",
    "763|Partition Labels|M",
    "678|Valid Parenthesis String|M",
  ],
  Intervals: [
    "57|Insert Interval|M",
    "56|Merge Intervals|M",
    "435|Non-overlapping Intervals|M",
    "252|Meeting Rooms|E",
    "253|Meeting Rooms II|M",
    "1851|Minimum Interval to Include Each Query|H",
  ],
  "Math & Geometry": [
    "48|Rotate Image|M",
    "54|Spiral Matrix|M",
    "73|Set Matrix Zeroes|M",
    "202|Happy Number|E",
    "66|Plus One|E",
    "50|Pow(x, n)|M",
    "43|Multiply Strings|M",
    "2013|Detect Squares|M",
  ],
  "Bit Manipulation": [
    "136|Single Number|E",
    "191|Number of 1 Bits|E",
    "338|Counting Bits|E",
    "190|Reverse Bits|E",
    "268|Missing Number|E",
    "371|Sum of Two Integers|M",
    "7|Reverse Integer|M",
  ],
};

// Referenced by the seed templates/patterns but not part of NeetCode 150.
const EXTRA: Record<string, string[]> = {
  Trees: [
    "111|Minimum Depth of Binary Tree|E",
    "112|Path Sum|E",
    "257|Binary Tree Paths|E",
    "103|Binary Tree Zigzag Level Order Traversal|M",
    "501|Find Mode in Binary Search Tree|E",
  ],
  "1-D DP": ["509|Fibonacci Number|E"],
};

const DIFFICULTY: Record<string, Difficulty> = { E: "Easy", M: "Medium", H: "Hard" };

function expand(raw: Record<string, string[]>): CatalogProblem[] {
  return Object.entries(raw).flatMap(([topic, entries]) =>
    entries.map((entry) => {
      const [number, name, difficulty] = entry.split("|");
      return { number: Number(number), name, topic, difficulty: DIFFICULTY[difficulty] };
    }),
  );
}

export const NEETCODE_150: CatalogProblem[] = expand(RAW);
export const EXTRA_PROBLEMS: CatalogProblem[] = expand(EXTRA);

const BY_NUMBER = new Map(
  [...NEETCODE_150, ...EXTRA_PROBLEMS].map((problem) => [problem.number, problem]),
);

export function catalogProblem(number: number): CatalogProblem | undefined {
  return BY_NUMBER.get(number);
}

// LeetCode slugs that don't follow the "lowercase, dashes" rule.
const SLUG_OVERRIDES: Record<number, string> = { 50: "powx-n" };

export function neetcodeUrl(problem: Pick<CatalogProblem, "name"> & { number?: number }) {
  const override = problem.number ? SLUG_OVERRIDES[problem.number] : undefined;
  if (override) return `https://leetcode.com/problems/${override}/`;
  const slug = problem.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `https://leetcode.com/problems/${slug}/`;
}
