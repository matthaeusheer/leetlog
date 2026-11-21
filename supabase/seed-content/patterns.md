## Recursion design

### When do I need a helper function?
- **Topics:** Recursion, Trees
- **Rule:** If the recursion needs a different signature than the given one → helper. Otherwise recurse on the given function directly.
- **Why:** A helper is an adapter between the public API and what the recursion needs: (1) extra state passed down, (2) return value ≠ answer, (3) collecting results.
- **Example:** Max Depth → no helper. Good Nodes / Validate BST → extra params. Diameter → returns height, answer is diameter. Binary Tree Paths → collects into `results`.
- **Trap:** Without LeetCode's fixed `-> int` signature, a tuple-returning function can *be* the public function, so no helper is needed.
- **Links:** Plain Recursion, Tree DFS; 104, 1448, 98, 543, 257

### Bottom-up vs top-down
- **Topics:** Recursion, Trees
- **Rule:** If the function returns a value → there is a combine (bottom-up) step. Top-down passes state via parameters; many solutions do both.
- **Why:** Bottom-up: children report up, the parent combines. Top-down: the parent hands state down.
- **Example:** Max Depth bottom-up: `1 + max(left, right)`. Good Nodes: max passed down, count returned up.
- **Trap:** Purely top-down (returns nothing, records via side effects) has no combine step, e.g. top-down Max Depth with `nonlocal best`.
- **Links:** Plain Recursion, Tree DFS; 104, 1448

### Bottom-up forces post-order; top-down is naturally pre-order
- **Topics:** Trees, Recursion
- **Rule:** Combining children's results → post-order (forced). Passing state down → pre-order (natural).
- **Why:** You can't combine results that don't exist yet.
- **Example:** `1 + max(...)` after the calls; `best = max(best, depth)` before them.
- **Trap:** In top-down, placement is flexible only if the node's work doesn't depend on the children or change the structure.
- **Links:** Tree DFS; 104

### Answer can be at any node: global best vs tuple
- **Topics:** Recursion, Trees
- **Rule:** If the answer may appear at any node (not just the root's return value) → a global best via `nonlocal`, or push the best up through a returned tuple.
- **Why:** The root's return value alone can't hold it.
- **Example:** Diameter, Max Path Sum, Balanced (`(height, is_balanced)`).
- **Trap:** `nonlocal` is shorter and more common; the tuple version is pure and easier to test. Mention both in interviews.
- **Links:** Tree DFS; 543, 124, 110

### Record vs return asymmetry
- **Topics:** Trees
- **Rule:** *Record* uses both sides (a path may bend here); *return* uses one side + 1 (the parent can only extend one side).
- **Example:** `best = max(best, left + right)`; `return 1 + max(left, right)`.
- **Trap:** `1 + height(child)` on each side double-counts edges.
- **Links:** Tree DFS; 543, 124

### Immutable vs mutable state passed down (backtracking invariant)
- **Topics:** Recursion, Backtracking
- **Rule:** Immutable state (int, bounds) needs no undo; mutable shared state (a list) must be undone: `append` … `pop()`.
- **Why:** Each frame has its own copy of an int; a list is one shared object. Invariant: when a call returns, `path` is exactly as it was when the call started.
- **Example:** Binary Tree Paths; later Subsets / Permutations / Combination Sum.
- **Trap:** Store `path.copy()`, not `path`. Otherwise every stored result is the same (later emptied) list.
- **Links:** Plain Recursion, Tree DFS; 257

### No-helper version = brute force → remove duplicated work
- **Topics:** Trees, Complexity
- **Rule:** If a clean recursive definition recomputes a helper value at every node, that's your brute force; optimize by computing both values in one pass.
- **Example:** `diameter = max(depth(L) + depth(R), diameter(L), diameter(R))` → O(n²) skewed / O(n log n) balanced → one pass O(n).
- **Trap:** None. It's the BUD "Duplicated work" step, and a great story for interview step 3 → 4.
- **Links:** Tree DFS; 543

### Naming helpers
- **Topics:** Recursion
- **Rule:** Helper returns a meaningful value → name it after that value (`height`, `count`, `is_valid`). Only traverses/records → `dfs` / `visit`. Avoid `helper`.
- **Example:** `height(node)` in Diameter makes "return height, record diameter" visible. Say once: "returns height, records diameter as a side effect."
- **Links:** Tree DFS; 543

## Trees

### Leaf check vs None base case
- **Topics:** Trees
- **Rule:** Always have the `None` base case. Add a leaf check only when the answer is defined at leaves.
- **Why:** "Not a leaf" still allows one missing child.
- **Example:** Path Sum, Min Depth, Binary Tree Paths need leaves.
- **Trap:** A leaf check without the `None` base case → `AttributeError` on one-child nodes (`[1, 2]`).
- **Links:** Tree DFS; 104, 111, 112, 257

### Update at every node vs only at leaves
- **Topics:** Trees
- **Rule:** Updating at every node is fine only if the value is monotonic along the path; otherwise update at leaves.
- **Example:** Max Depth: every node is fine (depth only grows). Min Depth: leaves only, or the root returns 1. Path Sum with negatives: leaves only.
- **Links:** Tree DFS; 104, 111, 112

### Traversal order matters when the work changes the structure
- **Topics:** Trees
- **Rule:** If the node's work changes what the recursion follows, check *when* it happens.
- **Example:** Invert Tree: swap before both calls (pre-order) or after both (post-order) works. In-order swaps between the calls → the already-inverted subtree moves right and gets inverted again; the original right subtree is never touched.
- **Trap:** If you must use in-order: `invert(left); swap; invert(left)`.
- **Links:** Tree DFS; 226

### Height in nodes vs edges
- **Topics:** Trees
- **Rule:** A path with k nodes has k − 1 edges. Pick one convention and state it out loud.
- **Why:** Nodes: `height(None) = 0`, leaf = 1. Edges: `height(None) = -1`, leaf = 0. Same recurrence, only the base case differs.
- **Example:** With node-height, the path through a node in edges = `height(left) + height(right)`.
- **Trap:** LeetCode mixes them: Max Depth counts nodes, Diameter counts edges.
- **Links:** Tree DFS; 104, 543

### BST definition, duplicates, balance
- **Topics:** Trees
- **Rule:** BST = every value in the whole left subtree < node < every value in the whole right subtree. Not just the children. Not necessarily balanced.
- **Why:** Balanced (heights differ ≤ 1) is a separate property (AVL, LeetCode 110). Sorted inserts make a skewed BST with h = n.
- **Example:** Duplicates are not allowed by default; otherwise one side (`<=`) or a count field. Ask in step 1: "Duplicates? Which side?"
- **Links:** Tree DFS; 98, 110, 501

### BFS visit order is the same with or without the level loop
- **Topics:** Trees, Graphs
- **Rule:** The queue (FIFO) alone gives level-order. The `for _ in range(len(queue))` loop only marks level boundaries.
- **Example:** Search → `while queue` only. Level Order / Right Side View → the level loop. Need each node's depth → queue `(node, depth)`.
- **Links:** Tree BFS; 102, 199

## Complexity

### DFS O(h) vs BFS O(w): shape decides
- **Topics:** Complexity, Trees
- **Rule:** DFS space = height (call stack: one frame per node on the current root-to-node path). BFS space = max width.
- **Why:** Perfect tree: h = log n, but w = ⌈n/2⌉ (BFS's worst case, DFS's best). Skewed: h = n, w = 1.
- **Trap:** Iterative DFS does **not** save space (explicit stack still O(h)); it only avoids the recursion limit.
- **Links:** Tree DFS, Tree BFS

### Why log n (h = log₂(n+1))
- **Topics:** Complexity
- **Rule:** log₂ n = how many times you can halve n to reach 1, equivalently how many doublings reach n.
- **Why:** A perfect tree has 1 + 2 + … + 2^(h−1) = 2^h − 1 = n nodes (binary: h ones = 2^h − 1) → h = log₂(n+1). The last level holds ≈ half the nodes.
- **Trap:** The log base doesn't matter in Big-O (it's a constant factor). Balanced (AVL) has h ≤ ~1.44 log n, still O(log n).
- **Links:** Tree DFS, Tree BFS

### No brute force? Argue the lower bound (BCR)
- **Topics:** Complexity, Interview
- **Rule:** If the obvious solution already matches what *any* solution must do, say so and move on.
- **Example:** Invert Tree / Max Depth: every node must be touched → Ω(n); traversal with O(1) per node is optimal.
- **Links:** 226, 104

### O(n) tree traversal assumes O(1) work per node
- **Topics:** Complexity
- **Rule:** Time = calls × work per call. State output space separately from auxiliary space.
- **Example:** Subtree of Another Tree is O(m·n); copying `path` at every leaf costs O(h) per leaf.
- **Links:** Tree DFS; 572, 257

## Python

### Closures
- **Topics:** Python
- **Rule:** A nested function remembers variables from its enclosing scope, even after that scope has finished.
- **Example:** The memo dict in a closure, shared by every recursive call without being passed as a parameter.
- **Links:** Memoization, Tree DFS

### nonlocal vs mutation (and why `+=` is a trap)
- **Topics:** Python
- **Rule:** Rebinding an outer name (`best = …`, `count += 1`) needs `nonlocal`. Mutating the object (`memo[k] = v`, `results.append(x)`) doesn't.
- **Why:** Python decides at compile time: any name binding in a function (`=`, `+=`, `for x in`, `def`, `import`) makes the name local → `UnboundLocalError` when it's read before assignment.
- **Trap:** `items += [x]` on an outer list is a binding too (`items = items.__iadd__(...)`) → error. Use `.extend()` or `nonlocal`.
- **Links:** Tree DFS; 543

### functools.cache vs lru_cache; nested vs top-level
- **Topics:** Python, DP
- **Rule:** `from functools import cache` (3.9+), or `lru_cache(maxsize=None)`. Decorate directly if the arguments fully determine the result; use a nested helper if the result depends on outer data.
- **Why:** A nested cache is rebuilt per outer call, so it doesn't leak between test cases. On a method, `self` becomes part of the key.
- **Trap:** On LeetCode `functools` is pre-imported, but write the import in interviews.
- **Links:** Memoization; 70, 509, 198

### Mutable default arguments
- **Topics:** Python
- **Rule:** Never write `def f(x, memo={})` or `path=[]`. Use `None` and create the object inside the function.
- **Why:** Defaults are evaluated once at definition time → shared across all calls.
- **Links:** Memoization

### Integer ceil division
- **Topics:** Python, Math
- **Rule:** ⌈a/b⌉ = `(a + b - 1) // b` or `-(-a // b)`. Avoid `math.ceil(a / b)` (float precision on huge ints) and `a // b + 1` (wrong when b divides a).
- **Example:** Max BFS width ⌈n/2⌉ = `(n + 1) // 2`. Koko Eating Bananas.
- **Links:** 875

### `or` / `and` short-circuit = free early exit in DFS
- **Topics:** Python, Trees
- **Rule:** `return dfs(left) or dfs(right)` skips the right subtree once the left one returns True; `and` stops on the first False.
- **Example:** Tree search; Same Tree (`and`).
- **Trap:** The worst case is still O(n).
- **Links:** Tree DFS; 100
