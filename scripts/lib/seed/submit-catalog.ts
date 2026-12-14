/**
 * The catalog behind the seeded Submissions: per NeetCode problem, hand-written
 * Python 3 that gets Accepted and the believable failed submits that come
 * before it (in the order a person would make them). Failing inputs and
 * outputs are in LeetCode's raw form (one argument per line), and each bug's
 * output is what the buggy code really prints for that input.
 */

export type FailedSubmit =
  | {
      status: "wrong_answer";
      code: string;
      passed: number;
      input: string;
      actual: string;
      expected: string;
    }
  | { status: "time_limit_exceeded"; code: string; passed: number; input: string }
  | { status: "runtime_error"; code: string; passed: number; input: string; error: string };

export type CatalogEntry = {
  /** NeetCode 150 name, as the generated log names the Problem. */
  problem: string;
  totalTests: number;
  /** Accepted runtime (ms) and memory (KB) ranges on LeetCode's Python 3 judge. */
  runtimeMs: [number, number];
  memoryKb: [number, number];
  code: string;
  failures: FailedSubmit[];
};

/** Strips the first newline and the indent of the block, so the code reads naturally here. */
function py(source: string): string {
  const lines = source
    .replace(/^\n/, "")
    .replace(/\n\s*$/, "")
    .split("\n");
  const indent = Math.min(
    ...lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length),
  );
  return lines.map((l) => l.slice(indent)).join("\n");
}

const TREE_NODE = py(`
  # Definition for a binary tree node.
  # class TreeNode:
  #     def __init__(self, val=0, left=None, right=None):
  #         self.val = val
  #         self.left = left
  #         self.right = right
`);
const tree = (body: string) => `${TREE_NODE}\n${py(body)}`;

const LIST_NODE = py(`
  # Definition for singly-linked list.
  # class ListNode:
  #     def __init__(self, x):
  #         self.val = x
  #         self.next = None
`);

export const SUBMIT_CATALOG: CatalogEntry[] = [
  {
    problem: "Two Sum",
    totalTests: 63,
    runtimeMs: [0, 4],
    memoryKb: [18300, 18900],
    code: py(`
      class Solution:
          def twoSum(self, nums: List[int], target: int) -> List[int]:
              seen = {}
              for i, x in enumerate(nums):
                  if target - x in seen:
                      return [seen[target - x], i]
                  seen[x] = i
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def twoSum(self, nums: List[int], target: int) -> List[int]:
                  seen = {}
                  for i, x in enumerate(nums):
                      seen[x] = i
                      if target - x in seen:
                          return [seen[target - x], i]
        `),
        passed: 1,
        input: "[3,2,4]\n6",
        actual: "[0,0]",
        expected: "[1,2]",
      },
    ],
  },
  {
    problem: "Valid Parentheses",
    totalTests: 99,
    runtimeMs: [0, 4],
    memoryKb: [17600, 18000],
    code: py(`
      class Solution:
          def isValid(self, s: str) -> bool:
              pairs = {")": "(", "]": "[", "}": "{"}
              stack = []
              for ch in s:
                  if ch in pairs:
                      if not stack or stack.pop() != pairs[ch]:
                          return False
                  else:
                      stack.append(ch)
              return not stack
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def isValid(self, s: str) -> bool:
                  pairs = {")": "(", "]": "[", "}": "{"}
                  stack = []
                  for ch in s:
                      if ch in pairs:
                          if not stack or stack.pop() != pairs[ch]:
                              return False
                      else:
                          stack.append(ch)
                  return True
        `),
        passed: 76,
        input: '"["',
        actual: "true",
        expected: "false",
      },
    ],
  },
  {
    problem: "Best Time to Buy and Sell Stock",
    totalTests: 212,
    runtimeMs: [18, 52],
    memoryKb: [26400, 27200],
    code: py(`
      class Solution:
          def maxProfit(self, prices: List[int]) -> int:
              lowest = prices[0]
              best = 0
              for price in prices:
                  lowest = min(lowest, price)
                  best = max(best, price - lowest)
              return best
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def maxProfit(self, prices: List[int]) -> int:
                  return max(prices) - min(prices)
        `),
        passed: 0,
        input: "[7,1,5,3,6,4]",
        actual: "6",
        expected: "5",
      },
    ],
  },
  {
    problem: "Longest Substring Without Repeating Characters",
    totalTests: 988,
    runtimeMs: [8, 24],
    memoryKb: [17700, 18100],
    code: py(`
      class Solution:
          def lengthOfLongestSubstring(self, s: str) -> int:
              last = {}
              left = best = 0
              for right, ch in enumerate(s):
                  if ch in last and last[ch] >= left:
                      left = last[ch] + 1
                  last[ch] = right
                  best = max(best, right - left + 1)
              return best
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def lengthOfLongestSubstring(self, s: str) -> int:
                  last = {}
                  left = best = 0
                  for right, ch in enumerate(s):
                      if ch in last:
                          left = last[ch] + 1
                      last[ch] = right
                      best = max(best, right - left + 1)
                  return best
        `),
        passed: 407,
        input: '"abba"',
        actual: "3",
        expected: "2",
      },
    ],
  },
  {
    problem: "Group Anagrams",
    totalTests: 126,
    runtimeMs: [6, 16],
    memoryKb: [20100, 21300],
    code: py(`
      class Solution:
          def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
              groups = defaultdict(list)
              for word in strs:
                  count = [0] * 26
                  for ch in word:
                      count[ord(ch) - ord("a")] += 1
                  groups[tuple(count)].append(word)
              return list(groups.values())
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
                  groups = defaultdict(list)
                  for word in strs:
                      groups[frozenset(word)].append(word)
                  return list(groups.values())
        `),
        passed: 115,
        input: '["ddddddddddg","dgggggggggg"]',
        actual: '[["ddddddddddg","dgggggggggg"]]',
        expected: '[["ddddddddddg"],["dgggggggggg"]]',
      },
    ],
  },
  {
    problem: "Two Sum II - Input Array Is Sorted",
    totalTests: 24,
    runtimeMs: [0, 4],
    memoryKb: [18000, 18400],
    code: py(`
      class Solution:
          def twoSum(self, numbers: List[int], target: int) -> List[int]:
              left, right = 0, len(numbers) - 1
              while left < right:
                  total = numbers[left] + numbers[right]
                  if total == target:
                      return [left + 1, right + 1]
                  if total < target:
                      left += 1
                  else:
                      right -= 1
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def twoSum(self, numbers: List[int], target: int) -> List[int]:
                  left, right = 0, len(numbers) - 1
                  while left < right:
                      total = numbers[left] + numbers[right]
                      if total == target:
                          return [left, right]
                      if total < target:
                          left += 1
                      else:
                          right -= 1
        `),
        passed: 0,
        input: "[2,7,11,15]\n9",
        actual: "[0,1]",
        expected: "[1,2]",
      },
    ],
  },
  {
    problem: "3Sum",
    totalTests: 313,
    runtimeMs: [480, 760],
    memoryKb: [20400, 21000],
    code: py(`
      class Solution:
          def threeSum(self, nums: List[int]) -> List[List[int]]:
              nums.sort()
              triplets = []
              for i, x in enumerate(nums):
                  if x > 0:
                      break
                  if i > 0 and x == nums[i - 1]:
                      continue
                  left, right = i + 1, len(nums) - 1
                  while left < right:
                      total = x + nums[left] + nums[right]
                      if total < 0:
                          left += 1
                      elif total > 0:
                          right -= 1
                      else:
                          triplets.append([x, nums[left], nums[right]])
                          left += 1
                          right -= 1
                          while left < right and nums[left] == nums[left - 1]:
                              left += 1
              return triplets
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def threeSum(self, nums: List[int]) -> List[List[int]]:
                  nums.sort()
                  triplets = []
                  for i, x in enumerate(nums):
                      left, right = i + 1, len(nums) - 1
                      while left < right:
                          total = x + nums[left] + nums[right]
                          if total < 0:
                              left += 1
                          elif total > 0:
                              right -= 1
                          else:
                              triplets.append([x, nums[left], nums[right]])
                              left += 1
                              right -= 1
                  return triplets
        `),
        passed: 0,
        input: "[-1,0,1,2,-1,-4]",
        actual: "[[-1,-1,2],[-1,0,1],[-1,0,1]]",
        expected: "[[-1,-1,2],[-1,0,1]]",
      },
    ],
  },
  {
    problem: "Min Stack",
    totalTests: 31,
    runtimeMs: [40, 64],
    memoryKb: [20900, 21500],
    code: py(`
      class MinStack:

          def __init__(self):
              self.stack = []

          def push(self, val: int) -> None:
              low = min(val, self.stack[-1][1]) if self.stack else val
              self.stack.append((val, low))

          def pop(self) -> None:
              self.stack.pop()

          def top(self) -> int:
              return self.stack[-1][0]

          def getMin(self) -> int:
              return self.stack[-1][1]
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class MinStack:

              def __init__(self):
                  self.stack = []
                  self.low = float("inf")

              def push(self, val: int) -> None:
                  self.stack.append(val)
                  self.low = min(self.low, val)

              def pop(self) -> None:
                  self.stack.pop()

              def top(self) -> int:
                  return self.stack[-1]

              def getMin(self) -> int:
                  return self.low
        `),
        passed: 0,
        input:
          '["MinStack","push","push","push","getMin","pop","top","getMin"]\n[[],[-2],[0],[-3],[],[],[],[]]',
        actual: "[null,null,null,null,-3,null,0,-3]",
        expected: "[null,null,null,null,-3,null,0,-2]",
      },
    ],
  },
  {
    problem: "Search a 2D Matrix",
    totalTests: 133,
    runtimeMs: [0, 4],
    memoryKb: [18000, 18400],
    code: py(`
      class Solution:
          def searchMatrix(self, matrix: List[List[int]], target: int) -> bool:
              rows, cols = len(matrix), len(matrix[0])
              low, high = 0, rows * cols - 1
              while low <= high:
                  mid = (low + high) // 2
                  value = matrix[mid // cols][mid % cols]
                  if value == target:
                      return True
                  if value < target:
                      low = mid + 1
                  else:
                      high = mid - 1
              return False
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def searchMatrix(self, matrix: List[List[int]], target: int) -> bool:
                  rows, cols = len(matrix), len(matrix[0])
                  low, high = 0, rows * cols - 1
                  while low <= high:
                      mid = (low + high) // 2
                      value = matrix[mid // rows][mid % rows]
                      if value == target:
                          return True
                      if value < target:
                          low = mid + 1
                      else:
                          high = mid - 1
                  return False
        `),
        passed: 2,
        input: "[[1,3,5,7],[10,11,16,20],[23,30,34,60]]\n7",
        actual: "false",
        expected: "true",
      },
    ],
  },
  {
    problem: "Koko Eating Bananas",
    totalTests: 126,
    runtimeMs: [180, 320],
    memoryKb: [18800, 19400],
    code: py(`
      class Solution:
          def minEatingSpeed(self, piles: List[int], h: int) -> int:
              low, high = 1, max(piles)
              while low < high:
                  speed = (low + high) // 2
                  hours = sum((pile + speed - 1) // speed for pile in piles)
                  if hours <= h:
                      high = speed
                  else:
                      low = speed + 1
              return low
    `),
    failures: [
      {
        status: "time_limit_exceeded",
        code: py(`
          class Solution:
              def minEatingSpeed(self, piles: List[int], h: int) -> int:
                  speed = 1
                  while sum(math.ceil(pile / speed) for pile in piles) > h:
                      speed += 1
                  return speed
        `),
        passed: 115,
        input: "[1000000000]\n2",
      },
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def minEatingSpeed(self, piles: List[int], h: int) -> int:
                  low, high = 1, max(piles)
                  while low < high:
                      speed = (low + high) // 2
                      hours = sum(pile // speed for pile in piles)
                      if hours <= h:
                          high = speed
                      else:
                          low = speed + 1
                  return low
        `),
        passed: 0,
        input: "[3,6,7,11]\n8",
        actual: "3",
        expected: "4",
      },
    ],
  },
  {
    problem: "Linked List Cycle",
    totalTests: 26,
    runtimeMs: [36, 56],
    memoryKb: [19300, 19800],
    code: `${LIST_NODE}\n\n${py(`
      class Solution:
          def hasCycle(self, head: Optional[ListNode]) -> bool:
              slow = fast = head
              while fast and fast.next:
                  slow = slow.next
                  fast = fast.next.next
                  if slow is fast:
                      return True
              return False
    `)}`,
    failures: [],
  },
  {
    problem: "Invert Binary Tree",
    totalTests: 77,
    runtimeMs: [0, 4],
    memoryKb: [17600, 18000],
    code: tree(`
      class Solution:
          def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
              if root:
                  root.left, root.right = self.invertTree(root.right), self.invertTree(root.left)
              return root
    `),
    failures: [
      {
        status: "wrong_answer",
        code: tree(`
          class Solution:
              def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
                  if root:
                      root.left = self.invertTree(root.right)
                      root.right = self.invertTree(root.left)
                  return root
        `),
        passed: 0,
        input: "[4,2,7,1,3,6,9]",
        actual: "[4,7,7,9,9,9,9]",
        expected: "[4,7,2,9,6,3,1]",
      },
    ],
  },
  {
    problem: "Maximum Depth of Binary Tree",
    totalTests: 39,
    runtimeMs: [0, 8],
    memoryKb: [18700, 19300],
    code: tree(`
      class Solution:
          def maxDepth(self, root: Optional[TreeNode]) -> int:
              if not root:
                  return 0
              return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))
    `),
    failures: [],
  },
  {
    problem: "Binary Tree Level Order Traversal",
    totalTests: 35,
    runtimeMs: [0, 4],
    memoryKb: [18000, 18500],
    code: tree(`
      class Solution:
          def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:
              if not root:
                  return []
              levels = []
              queue = deque([root])
              while queue:
                  level = []
                  for _ in range(len(queue)):
                      node = queue.popleft()
                      level.append(node.val)
                      if node.left:
                          queue.append(node.left)
                      if node.right:
                          queue.append(node.right)
                  levels.append(level)
              return levels
    `),
    failures: [
      {
        status: "runtime_error",
        code: tree(`
          class Solution:
              def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:
                  levels = []
                  queue = deque([root])
                  while queue:
                      level = []
                      for _ in range(len(queue)):
                          node = queue.popleft()
                          level.append(node.val)
                          if node.left:
                              queue.append(node.left)
                          if node.right:
                              queue.append(node.right)
                      levels.append(level)
                  return levels
        `),
        passed: 2,
        input: "[]",
        error: [
          "AttributeError: 'NoneType' object has no attribute 'val'",
          "    level.append(node.val)",
          "                 ^^^^^^^^",
          "Line 15 in levelOrder (Solution.py)",
          "    ret = Solution().levelOrder(param_1)",
          "          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^",
          "Line 50 in _driver (Solution.py)",
          "    _driver()",
          "Line 61 in <module> (Solution.py)",
        ].join("\n"),
      },
    ],
  },
  {
    problem: "Validate Binary Search Tree",
    totalTests: 85,
    runtimeMs: [0, 8],
    memoryKb: [19500, 20200],
    code: tree(`
      class Solution:
          def isValidBST(self, root: Optional[TreeNode]) -> bool:
              def valid(node: Optional[TreeNode], low: float, high: float) -> bool:
                  if not node:
                      return True
                  if not low < node.val < high:
                      return False
                  return valid(node.left, low, node.val) and valid(node.right, node.val, high)

              return valid(root, float("-inf"), float("inf"))
    `),
    failures: [
      {
        status: "wrong_answer",
        code: tree(`
          class Solution:
              def isValidBST(self, root: Optional[TreeNode]) -> bool:
                  if not root:
                      return True
                  if root.left and root.left.val >= root.val:
                      return False
                  if root.right and root.right.val <= root.val:
                      return False
                  return self.isValidBST(root.left) and self.isValidBST(root.right)
        `),
        passed: 71,
        input: "[5,4,6,null,null,3,7]",
        actual: "true",
        expected: "false",
      },
    ],
  },
  {
    problem: "Binary Tree Maximum Path Sum",
    totalTests: 96,
    runtimeMs: [8, 20],
    memoryKb: [22000, 23400],
    code: tree(`
      class Solution:
          def maxPathSum(self, root: Optional[TreeNode]) -> int:
              best = root.val

              def gain(node: Optional[TreeNode]) -> int:
                  nonlocal best
                  if not node:
                      return 0
                  left = max(gain(node.left), 0)
                  right = max(gain(node.right), 0)
                  best = max(best, node.val + left + right)
                  return node.val + max(left, right)

              gain(root)
              return best
    `),
    failures: [
      {
        status: "wrong_answer",
        code: tree(`
          class Solution:
              def maxPathSum(self, root: Optional[TreeNode]) -> int:
                  best = root.val

                  def gain(node: Optional[TreeNode]) -> int:
                      nonlocal best
                      if not node:
                          return 0
                      left = max(gain(node.left), 0)
                      right = max(gain(node.right), 0)
                      best = max(best, node.val + left + right)
                      return node.val + left + right

                  gain(root)
                  return best
        `),
        passed: 2,
        input: "[1,2,3,4,5]",
        actual: "15",
        expected: "11",
      },
      {
        status: "wrong_answer",
        code: tree(`
          class Solution:
              def maxPathSum(self, root: Optional[TreeNode]) -> int:
                  best = 0

                  def gain(node: Optional[TreeNode]) -> int:
                      nonlocal best
                      if not node:
                          return 0
                      left = max(gain(node.left), 0)
                      right = max(gain(node.right), 0)
                      best = max(best, node.val + left + right)
                      return node.val + max(left, right)

                  gain(root)
                  return best
        `),
        passed: 62,
        input: "[-3]",
        actual: "0",
        expected: "-3",
      },
    ],
  },
  {
    problem: "Kth Largest Element in an Array",
    totalTests: 42,
    runtimeMs: [40, 70],
    memoryKb: [27500, 28600],
    code: py(`
      class Solution:
          def findKthLargest(self, nums: List[int], k: int) -> int:
              heap = nums[:k]
              heapq.heapify(heap)
              for x in nums[k:]:
                  if x > heap[0]:
                      heapq.heapreplace(heap, x)
              return heap[0]
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def findKthLargest(self, nums: List[int], k: int) -> int:
                  return sorted(nums, reverse=True)[k]
        `),
        passed: 0,
        input: "[3,2,1,5,6,4]\n2",
        actual: "4",
        expected: "5",
      },
    ],
  },
  {
    problem: "K Closest Points to Origin",
    totalTests: 87,
    runtimeMs: [28, 60],
    memoryKb: [21500, 22400],
    code: py(`
      class Solution:
          def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:
              heap = []
              for x, y in points:
                  dist = -(x * x + y * y)
                  if len(heap) < k:
                      heapq.heappush(heap, (dist, x, y))
                  elif dist > heap[0][0]:
                      heapq.heapreplace(heap, (dist, x, y))
              return [[x, y] for _, x, y in heap]
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:
                  heap = []
                  for x, y in points:
                      dist = x * x + y * y
                      if len(heap) < k:
                          heapq.heappush(heap, (dist, x, y))
                      elif dist < heap[0][0]:
                          heapq.heapreplace(heap, (dist, x, y))
                  return [[x, y] for _, x, y in heap]
        `),
        passed: 1,
        input: "[[3,3],[5,-1],[-2,4]]\n2",
        actual: "[[3,3],[5,-1]]",
        expected: "[[-2,4],[3,3]]",
      },
    ],
  },
  {
    problem: "Subsets",
    totalTests: 10,
    runtimeMs: [0, 3],
    memoryKb: [17700, 18000],
    code: py(`
      class Solution:
          def subsets(self, nums: List[int]) -> List[List[int]]:
              result = [[]]
              for x in nums:
                  result += [subset + [x] for subset in result]
              return result
    `),
    failures: [],
  },
  {
    problem: "Combination Sum",
    totalTests: 160,
    runtimeMs: [30, 60],
    memoryKb: [17600, 18000],
    code: py(`
      class Solution:
          def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:
              result = []
              combo = []

              def backtrack(start: int, remaining: int) -> None:
                  if remaining == 0:
                      result.append(combo[:])
                      return
                  for i in range(start, len(candidates)):
                      if candidates[i] <= remaining:
                          combo.append(candidates[i])
                          backtrack(i, remaining - candidates[i])
                          combo.pop()

              backtrack(0, target)
              return result
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:
                  result = []
                  combo = []

                  def backtrack(remaining: int) -> None:
                      if remaining == 0:
                          result.append(combo[:])
                          return
                      for c in candidates:
                          if c <= remaining:
                              combo.append(c)
                              backtrack(remaining - c)
                              combo.pop()

                  backtrack(target)
                  return result
        `),
        passed: 0,
        input: "[2,3,6,7]\n7",
        actual: "[[2,2,3],[2,3,2],[3,2,2],[7]]",
        expected: "[[2,2,3],[7]]",
      },
    ],
  },
  {
    problem: "Number of Islands",
    totalTests: 49,
    runtimeMs: [180, 260],
    memoryKb: [19200, 19900],
    code: py(`
      class Solution:
          def numIslands(self, grid: List[List[str]]) -> int:
              rows, cols = len(grid), len(grid[0])

              def sink(r: int, c: int) -> None:
                  if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":
                      return
                  grid[r][c] = "0"
                  sink(r + 1, c)
                  sink(r - 1, c)
                  sink(r, c + 1)
                  sink(r, c - 1)

              islands = 0
              for r in range(rows):
                  for c in range(cols):
                      if grid[r][c] == "1":
                          islands += 1
                          sink(r, c)
              return islands
    `),
    failures: [
      {
        status: "runtime_error",
        code: py(`
          class Solution:
              def numIslands(self, grid: List[List[str]]) -> int:
                  rows, cols = len(grid), len(grid[0])

                  def sink(r: int, c: int) -> None:
                      if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":
                          return
                      sink(r + 1, c)
                      sink(r - 1, c)
                      sink(r, c + 1)
                      sink(r, c - 1)

                  islands = 0
                  for r in range(rows):
                      for c in range(cols):
                          if grid[r][c] == "1":
                              islands += 1
                              sink(r, c)
                  return islands
        `),
        passed: 0,
        input:
          '[["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]',
        error: [
          "RecursionError: maximum recursion depth exceeded",
          '    if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":',
          "Line 6 in sink (Solution.py)",
          "    sink(r + 1, c)",
          "Line 8 in sink (Solution.py)",
          "    sink(r - 1, c)",
          "Line 9 in sink (Solution.py)",
          "  [Previous line repeated 995 more times]",
          "    sink(r, c)",
          "Line 18 in numIslands (Solution.py)",
        ].join("\n"),
      },
    ],
  },
  {
    problem: "Course Schedule",
    totalTests: 54,
    runtimeMs: [4, 12],
    memoryKb: [18400, 19200],
    code: py(`
      class Solution:
          def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:
              graph = [[] for _ in range(numCourses)]
              indegree = [0] * numCourses
              for course, pre in prerequisites:
                  graph[pre].append(course)
                  indegree[course] += 1

              queue = deque(c for c in range(numCourses) if indegree[c] == 0)
              taken = 0
              while queue:
                  course = queue.popleft()
                  taken += 1
                  for nxt in graph[course]:
                      indegree[nxt] -= 1
                      if indegree[nxt] == 0:
                          queue.append(nxt)
              return taken == numCourses
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:
                  graph = defaultdict(list)
                  for course, pre in prerequisites:
                      graph[course].append(pre)
                  visited = set()

                  def dfs(course: int) -> bool:
                      if course in visited:
                          return True
                      visited.add(course)
                      return all(dfs(pre) for pre in graph[course])

                  return all(dfs(c) for c in range(numCourses))
        `),
        passed: 1,
        input: "2\n[[1,0],[0,1]]",
        actual: "true",
        expected: "false",
      },
    ],
  },
  {
    problem: "Climbing Stairs",
    totalTests: 45,
    runtimeMs: [0, 3],
    memoryKb: [17500, 17900],
    code: py(`
      class Solution:
          def climbStairs(self, n: int) -> int:
              one, two = 1, 1
              for _ in range(n - 1):
                  one, two = one + two, one
              return one
    `),
    failures: [
      {
        status: "time_limit_exceeded",
        code: py(`
          class Solution:
              def climbStairs(self, n: int) -> int:
                  if n <= 2:
                      return n
                  return self.climbStairs(n - 1) + self.climbStairs(n - 2)
        `),
        passed: 21,
        input: "38",
      },
    ],
  },
  {
    problem: "House Robber",
    totalTests: 70,
    runtimeMs: [0, 3],
    memoryKb: [17600, 17900],
    code: py(`
      class Solution:
          def rob(self, nums: List[int]) -> int:
              prev = curr = 0
              for x in nums:
                  prev, curr = curr, max(curr, prev + x)
              return curr
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def rob(self, nums: List[int]) -> int:
                  return max(sum(nums[::2]), sum(nums[1::2]))
        `),
        passed: 49,
        input: "[2,1,1,2]",
        actual: "3",
        expected: "4",
      },
    ],
  },
  {
    problem: "Coin Change",
    totalTests: 189,
    runtimeMs: [520, 880],
    memoryKb: [17900, 18400],
    code: py(`
      class Solution:
          def coinChange(self, coins: List[int], amount: int) -> int:
              fewest = [0] + [amount + 1] * amount
              for total in range(1, amount + 1):
                  for coin in coins:
                      if coin <= total:
                          fewest[total] = min(fewest[total], fewest[total - coin] + 1)
              return fewest[amount] if fewest[amount] <= amount else -1
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def coinChange(self, coins: List[int], amount: int) -> int:
                  coins.sort(reverse=True)
                  used = 0
                  for coin in coins:
                      used += amount // coin
                      amount %= coin
                  return used if amount == 0 else -1
        `),
        passed: 33,
        input: "[186,419,83,408]\n6249",
        actual: "-1",
        expected: "20",
      },
    ],
  },
  {
    problem: "Longest Increasing Subsequence",
    totalTests: 55,
    runtimeMs: [0, 8],
    memoryKb: [17900, 18300],
    code: py(`
      class Solution:
          def lengthOfLIS(self, nums: List[int]) -> int:
              tails = []
              for x in nums:
                  i = bisect_left(tails, x)
                  if i == len(tails):
                      tails.append(x)
                  else:
                      tails[i] = x
              return len(tails)
    `),
    failures: [
      {
        status: "time_limit_exceeded",
        code: py(`
          class Solution:
              def lengthOfLIS(self, nums: List[int]) -> int:
                  def best(i: int, prev: int) -> int:
                      if i == len(nums):
                          return 0
                      skip = best(i + 1, prev)
                      if prev == -1 or nums[i] > nums[prev]:
                          return max(skip, 1 + best(i + 1, i))
                      return skip

                  return best(0, -1)
        `),
        passed: 22,
        input:
          "[1,3,6,7,9,4,10,5,6,11,15,12,18,13,21,17,24,20,26,23,29,27,31,28,35,30,36,33,40,38,42,39,45,41,47,44,50,46,52,49,55,51,57,54,60,56,62,58,64,61]",
      },
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def lengthOfLIS(self, nums: List[int]) -> int:
                  tails = []
                  for x in nums:
                      i = bisect_right(tails, x)
                      if i == len(tails):
                          tails.append(x)
                      else:
                          tails[i] = x
                  return len(tails)
        `),
        passed: 2,
        input: "[7,7,7,7,7,7,7]",
        actual: "7",
        expected: "1",
      },
    ],
  },
  {
    problem: "Merge Intervals",
    totalTests: 172,
    runtimeMs: [4, 12],
    memoryKb: [20000, 20800],
    code: py(`
      class Solution:
          def merge(self, intervals: List[List[int]]) -> List[List[int]]:
              intervals.sort(key=lambda iv: iv[0])
              merged = [intervals[0]]
              for start, end in intervals[1:]:
                  if start <= merged[-1][1]:
                      merged[-1][1] = max(merged[-1][1], end)
                  else:
                      merged.append([start, end])
              return merged
    `),
    failures: [
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def merge(self, intervals: List[List[int]]) -> List[List[int]]:
                  intervals.sort(key=lambda iv: iv[0])
                  merged = [intervals[0]]
                  for start, end in intervals[1:]:
                      if start < merged[-1][1]:
                          merged[-1][1] = max(merged[-1][1], end)
                      else:
                          merged.append([start, end])
                  return merged
        `),
        passed: 1,
        input: "[[1,4],[4,5]]",
        actual: "[[1,4],[4,5]]",
        expected: "[[1,5]]",
      },
      {
        status: "wrong_answer",
        code: py(`
          class Solution:
              def merge(self, intervals: List[List[int]]) -> List[List[int]]:
                  intervals.sort(key=lambda iv: iv[0])
                  merged = [intervals[0]]
                  for start, end in intervals[1:]:
                      if start <= merged[-1][1]:
                          merged[-1][1] = end
                      else:
                          merged.append([start, end])
                  return merged
        `),
        passed: 118,
        input: "[[1,4],[2,3]]",
        actual: "[[1,3]]",
        expected: "[[1,4]]",
      },
    ],
  },
];
