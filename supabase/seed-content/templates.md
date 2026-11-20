# Plain Recursion

## Topic
Recursion

## Signals
- Problem defined in terms of smaller versions of itself
- Divide and conquer
- Nested structures (trees, nested lists)

## Data structures
- Call stack (implicit)
- Trees, linked lists

## Template

### Example 1: Given signature fits, no helper
```python
def max_depth(root):
    if not root:                                # base case
        return 0
    left_depth = max_depth(root.left)           # recurse on smaller input
    right_depth = max_depth(root.right)
    return 1 + max(left_depth, right_depth)     # combine
```

### Example 2: Helper, state passed down (Count Good Nodes, 1448)
```python
def good_nodes(root):
    def count(node, max_so_far):                    # helper: needs extra state
        if not node:
            return 0
        is_good = node.val >= max_so_far
        max_so_far = max(max_so_far, node.val)      # each frame has its own copy, no undo needed
        return int(is_good) + count(node.left, max_so_far) + count(node.right, max_so_far)

    return count(root, float("-inf"))
```

## Time complexity
Number of calls × work per call. Tree traversal: each node once → O(n). Naive branching recursion: ~branching^depth calls, e.g. O(2^n) for naive Fibonacci.

## Space complexity
O(max recursion depth) for the call stack. Trees: O(h).

## Variations
- Carry state down via parameters
- Helper needed when the recursion's signature ≠ the given one: extra state passed down (bounds, max so far); return value ≠ answer (record via `nonlocal` or return a tuple); collecting results into a list
- Divide and conquer (split in half)
- Iterative with an explicit stack

## Pitfalls
- Missing or wrong base case
- Input not shrinking
- Forgetting stack space in the complexity analysis
- Slicing (O(k) copy) instead of passing indices
- Recursion limit (~1000 in Python)
- Mutable state passed down (e.g. a `path` list) is shared by every frame → undo with `append`…`pop()` (backtracking) and store `path.copy()`

## Problems
Max Depth of Binary Tree (104), Invert Binary Tree (226), Same Tree (100), Reverse Linked List (206), Merge Two Sorted Lists (21), Pow(x, n) (50), Count Good Nodes (1448)

---

# Memoization

## Topic
Recursion

## Signals
- Overlapping subproblems (the same computation repeated)
- Brute-force recursion is exponential but has few distinct states (count the ways, min/max cost, is it possible)

## Data structures
- Hash map (`dict`) or `functools.cache`

## Template

### Example 1: Climbing Stairs with @cache (nested helper)
```python
from functools import cache

def climb_stairs(num_stairs):
    @cache
    def count_ways(remaining):
        if remaining <= 1:                        # base case
            return 1
        return count_ways(remaining - 1) + count_ways(remaining - 2)

    return count_ways(num_stairs)
```

### Example 2: Climbing Stairs with a manual memo dict (closure)
```python
def climb_stairs(num_stairs):
    memo = {}

    def count_ways(remaining):
        if remaining <= 1:
            return 1
        if remaining not in memo:
            memo[remaining] = count_ways(remaining - 1) + count_ways(remaining - 2)
        return memo[remaining]

    return count_ways(num_stairs)
```

### Example 3: Fibonacci, @cache directly (signature fits, pure function)
```python
from functools import cache

@cache
def fib(n: int) -> int:
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)
```

## Time complexity
Distinct states × work per state

## Space complexity
O(states) for the cache + O(depth) for the call stack

## Variations
- Multi-dimensional state: `(row, col)`, `(index, remaining)`
- Convert to bottom-up DP later
- `@cache` directly on the function if its arguments fully determine the result; nested helper with `@cache` if it depends on outer data (e.g. `nums`), giving a fresh cache per input
- `@cache` is Python 3.9+; otherwise `@lru_cache(maxsize=None)` (both from `functools`)

## Pitfalls
- Unhashable arguments (lists) → pass indices or tuples
- Non-pure function (side effects) → cached results are wrong
- Mutable default argument `memo={}` → shared across calls and test cases; use `memo=None`
- `@cache` on a LeetCode method → `self` becomes part of the key; prefer a nested helper
- Recursion limit

## Problems
Climbing Stairs (70), Fibonacci Number (509), House Robber (198), Coin Change (322), Unique Paths (62), Decode Ways (91), Word Break (139)

---

# Tree DFS (recursive)

## Topic
Trees

## Signals
- Binary tree / BST; "depth", "height", "path", "subtree", "balanced", "same", "validate"

## Data structures
- Recursion (call stack); `nonlocal` for a global best value

## Template

### Example 1: Bottom-up, return one thing and record another (Diameter, 543)
```python
def diameter_of_binary_tree(root):
    best = 0

    def height(node):                           # returns height (nodes); records diameter (edges)
        nonlocal best
        if not node:
            return 0
        left_height = height(node.left)
        right_height = height(node.right)
        best = max(best, left_height + right_height)   # record: both sides, no +1
        return 1 + max(left_height, right_height)       # return: one side + 1

    height(root)
    return best
```

### Example 2: Bottom-up, pure tuple version (no nonlocal)
```python
def height_and_diameter(node) -> tuple[int, int]:
    if not node:
        return 0, 0
    left_height, left_diameter = height_and_diameter(node.left)
    right_height, right_diameter = height_and_diameter(node.right)
    height = 1 + max(left_height, right_height)
    diameter = max(left_diameter, right_diameter, left_height + right_height)
    return height, diameter
```

### Example 3: Top-down, state passed down (Validate BST, 98)
```python
def is_valid_bst(root):
    def valid(node, low, high):
        if not node:
            return True
        if not (low < node.val < high):
            return False
        return valid(node.left, low, node.val) and valid(node.right, node.val, high)

    return valid(root, float("-inf"), float("inf"))
```

### Example 4: Collect results + backtracking (Binary Tree Paths, 257)
```python
def binary_tree_paths(root):
    results = []

    def dfs(node, path):
        if not node:
            return
        path.append(str(node.val))
        if not node.left and not node.right:        # leaf: path complete
            results.append("->".join(path))
        dfs(node.left, path)
        dfs(node.right, path)
        path.pop()                                  # backtrack: path is shared

    dfs(root, [])
    return results
```

### Example 5: Iterative in-order (BST → sorted order; avoids the recursion limit)
```python
stack, node = [], root
while stack or node:
    while node:
        stack.append(node)
        node = node.left
    node = stack.pop()
    # visit(node)
    node = node.right
```

## Time complexity
O(n), assuming O(1) work per node (e.g. Subtree of Another Tree is O(m·n))

## Space complexity
O(h): O(log n) balanced, O(n) skewed. Output space stated separately.

## Variations
- Bottom-up (post-order): children report up; global best via `nonlocal` or a tuple return
- Top-down (pre-order): state passed down as parameters (Good Nodes, Validate BST bounds)
- BST: use ordering to go only left/right (LCA, search); in-order = sorted (Kth Smallest)
- Brute force for "answer at any node" problems: recompute a helper value per node (e.g. maxDepth inside diameter → O(n²) skewed / O(n log n) balanced) → optimize by computing both in one pass

## Pitfalls
- Missing `None` base case; a leaf check alone doesn't cover one-child nodes
- Confusing what you *return to the parent* with what you *record as the answer*
- Validate BST: checking only the direct children instead of bounds
- Height in nodes vs edges, i.e. off-by-one (state your convention)
- Invert Tree: in-order swapping doesn't work (it inverts the same subtree twice); use pre- or post-order
- Recursion limit (~1000) on skewed trees → mention the iterative alternative

## Problems
Invert Binary Tree (226), Max Depth (104), Diameter (543), Balanced Binary Tree (110), Same Tree (100), Subtree of Another Tree (572), LCA of BST (235), Count Good Nodes (1448), Validate BST (98), Kth Smallest in BST (230), Binary Tree Max Path Sum (124), Binary Tree Paths (257)

---

# Tree BFS (level-order)

## Topic
Trees

## Signals
- "level", "per depth", "right/left side view", "zigzag", "minimum depth", "closest to the root"

## Data structures
- `collections.deque` (double-ended queue)

## Template

### Example 1: Basic BFS (no level boundaries needed)
```python
from collections import deque

def contains(root, target) -> bool:
    if not root:
        return False
    queue = deque([root])
    while queue:
        node = queue.popleft()
        if node.val == target:
            return True
        if node.left:
            queue.append(node.left)
        if node.right:
            queue.append(node.right)
    return False
```

### Example 2: Level by level
```python
from collections import deque

def level_order(root) -> list[list[int]]:
    """Return values level by level, left to right."""
    if not root:
        return []
    levels = []
    queue = deque([root])
    while queue:
        level = []
        for _ in range(len(queue)):     # size is fixed at the start: one full level
            node = queue.popleft()
            level.append(node.val)
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        levels.append(level)
    return levels
```

### Example 3: Depth tracked in the queue (also the graph-BFS shortest-path form)
```python
queue = deque([(root, 1)])
while queue:
    node, depth = queue.popleft()
    if node.left:
        queue.append((node.left, depth + 1))
    if node.right:
        queue.append((node.right, depth + 1))
```

## Time complexity
O(n)

## Space complexity
O(w), where w = max width ≤ ⌈n/2⌉ (reached by a perfect tree) → O(n)

## Variations
- Keep only the last node of each level (Right Side View)
- Reverse every other level (Zigzag)
- Return early at the first leaf (Min Depth)
- Queue `(node, depth)` tuples instead of the level loop

## Pitfalls
- `list.pop(0)` is O(n); use `deque.popleft()`, which is O(1)
- Not fixing `len(queue)` before the inner loop
- Forgetting `if not root`
- The level loop does **not** change the visit order; it only marks where levels end

## Problems
Binary Tree Level Order Traversal (102), Right Side View (199), Min Depth (111), Zigzag (103), Serialize/Deserialize (297)
