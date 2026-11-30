# LeetLog: Handover

> Handover for building **LeetLog**, a personal DSA (data structures & algorithms) interview-prep tool. Repo name: `leetlog`.
> Written from a planning session; hand this to Claude Code as the starting spec.

---

## 1. Context & Goal

I'm a senior software engineer preparing for big-tech DSA coding interviews, working through **Neetcode 150** in **Python**.
Right now my knowledge is spread across three places:

| Today | Problem |
|---|---|
| **Google Sheet:** Problem Solve Tracker | I like it. Keep the same experience (colored select chips, quick entry) |
| **Google Doc:** DSA templates (2-column table per pattern) | Code in table cells is painful; badly structured; not searchable |
| **Insights:** decision rules, mental models, traps | No home at all |

**Goal:** one small web app that holds **problems/attempts, templates, and insights**, links them to each other, is fully searchable, and shows what's due for review.

**Scope rule:** build a tight MVP, then go back to solving problems. Add features only when a real need shows up.

### Out of scope (MVP)
Multiple users, mobile app, AI features, executing code, Anki export (maybe later), rich-text editor (Markdown is enough).

---

## 2. Stack (defaults; confirm with me if you strongly prefer otherwise)

- **Next.js (App Router) + TypeScript + Tailwind + shadcn/ui** (Combobox, Command palette, Dialog, Badge)
- **TanStack Table** for the spreadsheet-like tracker
- **Supabase**: Postgres, Auth, full-text search
- **Markdown** rendering: `react-markdown` + **Shiki** for code highlighting (Python by default)
- Deploy on **Vercel**
- **Auth:** single user. Supabase Auth with a magic link, sign-ups disabled, RLS restricted to the authenticated owner.
- Note: Supabase may pause inactive free-tier projects. The nightly export job (section 7) probably keeps it active; verify against the current terms.

---

## 3. Data Model

Key decision: **split `problems` from `attempts`**. A problem can be solved several times (e.g. *Contains Duplicate* appears twice in my sheet). Each tracker row = one attempt.

```sql
create type difficulty   as enum ('Easy', 'Medium', 'Hard');
create type solve_status as enum ('Yes', 'With hints', 'With solutions', 'No');

create table topics (
  id         uuid primary key default gen_random_uuid(),
  name       text unique not null,
  color_bg   text not null,          -- hex
  color_fg   text not null,          -- hex
  position   int  not null
);

create table problems (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  url         text,                  -- LeetCode / Neetcode link
  topic_id    uuid references topics(id),
  difficulty  difficulty,
  created_at  timestamptz default now()
);

create table attempts (
  id              uuid primary key default gen_random_uuid(),
  problem_id      uuid not null references problems(id) on delete cascade,
  attempted_on    date not null default current_date,
  time_taken_min  int,
  redo_on         date,
  review_on       date,
  solved_before   boolean,           -- manual: had I solved it before (even outside this tool)?
  solved          solve_status,
  reflection      text,              -- markdown
  created_at      timestamptz default now()
);

create table templates (
  id               uuid primary key default gen_random_uuid(),
  name             text unique not null,       -- e.g. "Tree BFS (level-order)"
  topic_id         uuid references topics(id),
  signals          text,   -- markdown (bullet list)
  data_structures  text,   -- markdown
  time_complexity  text,   -- markdown
  space_complexity text,   -- markdown
  variations       text,   -- markdown
  pitfalls         text,   -- markdown
  updated_at       timestamptz default now()
);

create table code_examples (
  id           uuid primary key default gen_random_uuid(),
  template_id  uuid not null references templates(id) on delete cascade,
  title        text not null,          -- "Example 1: Basic BFS"
  language     text not null default 'python',
  code         text not null,
  position     int  not null
);

create table insights (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null,
  rule                 text not null,   -- one sentence, ideally "If X -> do Y"
  why                  text,            -- markdown
  example              text,            -- markdown (may contain code)
  trap                 text,            -- markdown: counterexample / where the rule breaks
  next_review          date,
  review_interval_days int default 1,
  created_at           timestamptz default now(),
  updated_at           timestamptz default now()
);

-- many-to-many links
create table template_problems (template_id uuid references templates(id) on delete cascade,
                                problem_id  uuid references problems(id)  on delete cascade,
                                primary key (template_id, problem_id));
create table insight_templates (insight_id  uuid references insights(id)  on delete cascade,
                                template_id uuid references templates(id) on delete cascade,
                                primary key (insight_id, template_id));
create table insight_problems  (insight_id  uuid references insights(id)  on delete cascade,
                                problem_id  uuid references problems(id)  on delete cascade,
                                primary key (insight_id, problem_id));
create table insight_topics    (insight_id  uuid references insights(id)  on delete cascade,
                                topic_id    uuid references topics(id)    on delete cascade,
                                primary key (insight_id, topic_id));
```

**Full-text search:** add generated `tsvector` columns + GIN indexes on problems (name), attempts (reflection), templates (all text fields), code_examples (title, code), and insights (all text fields). Use the **`simple`** config: my notes mix **English and German**. Expose a single search RPC that returns `(type, id, title, snippet)`.

### Seed: topics (from my sheet, in this order; colors approximate)

| Topic | bg | fg |
|---|---|---|
| Arrays & Hashing | `#F6CFCB` | `#9B1C1C` |
| Two Pointers | `#F7C9A9` | `#7A3410` |
| Sliding Window | `#FBE7A1` | `#6B4E00` |
| Stack | `#D4EDBC` | `#2E5E1E` |
| Binary Search | `#C9E3F7` | `#1D4E89` |
| Linked List | `#C9D9E0` | `#2F4A57` |
| Trees | `#E3D3F0` | `#4B2A6B` |
| Tries | `#333333` | `#FFFFFF` |
| Heap / Prio Queue | `#A31F1F` | `#FFFFFF` |
| Backtracking | `#6B3A1E` | `#F5D7B5` |
| Graphs | `#3D3424` | `#F7E08A` |
| Advanced Graphs | `#2F5E3C` | `#D6F0C8` |
| 1-D DP | `#1F4FA0` | `#FFFFFF` |
| 2-D DP | `#2B4A5A` | `#FFFFFF` |
| Greedy | `#4B2B7F` | `#FFFFFF` |
| Intervals | `#6CC8DC` | `#0F3B45` |
| Math & Geometry | `#E0688A` | `#3A0B1A` |
| Bit Manipulation | `#F0A830` | `#3A2400` |
| Recursion | `#E3D3F0` | `#4B2A6B` |

Chip colors for enums: **Difficulty:** Easy = green, Medium = yellow, Hard = red. **Solved:** Yes = green, With hints = yellow, With solutions = orange/salmon, No = purple. **Solved before:** Yes = yellow, No = purple.

---

## 4. Pages & UX

### 4.1 Tracker (`/`): the main screen, must feel like my sheet
Columns, in this order: **Name · Date · Topic · Difficulty · Time taken [min] · Redo [Date] · Review [Date] · Solved Before? · Solved? · Reflection**

- One row = one **attempt**, joined with its problem.
- **Inline editing** of every cell. Enums and topics use **colored chips** with a dropdown and **type-to-search** (like the sheet's dropdown: chips listed with colors, checkmark on the selected one).
- **Name** cell: links to the problem URL. A second affordance (icon) opens the problem's detail page.
- **Add row:** a name field with typeahead. Picking an existing problem creates a new attempt (prefilled topic/difficulty). A new name creates the problem too.
- Sort by any column; filter by topic, difficulty, solved status, date range. Sticky header. Long reflections are truncated in the cell and expand on click or hover.
- Nice-to-have: keyboard navigation between cells.

### 4.2 Problem detail (`/problems/[id]`)
Attempt history, linked templates, linked insights (add or remove links here), URL.

### 4.3 Templates (`/templates`, `/templates/[id]`)
- Fixed sections, in order: **Signals · Data structures · Template (code examples) · Complexity (Time / Space) · Variations · Pitfalls · Problems**
- **Code examples:** multiple per template, titled, ordered, Shiki-highlighted, with a **copy button**.
- Edit as Markdown with a live preview. Code examples are edited in a plain code textarea (monospace, tab = 4 spaces).
- "Problems" = linked problems (from `template_problems`), shown as chips, plus backlinks from insights.
- **Markdown import:** paste a template in the format of Appendix A → parsed into fields + code examples. (I'll use this to migrate the rest of my Google Doc.)

### 4.4 Insights (`/insights`, `/insights/[id]`)
- A card grid filterable by topic. Each card shows **Title + Rule**; expand for Why / Example / Trap / Links.
- Link to templates, problems, topics.
- **Markdown import** in the format of Appendix B.

### 4.5 Review (`/review`)
- **Due today:** attempts with `redo_on <= today` or `review_on <= today` that have no newer attempt for that problem, plus insights with `next_review <= today`.
- Insight review: show the title, hide the rule (active recall) → reveal → **"Got it"** moves to the next interval in `[1, 3, 7, 21, 60]` days; **"Again"** resets it to 1.
- Problem redo: the button "Log attempt" opens a new-attempt form.

### 4.6 Global search (`Cmd+K`)
A command palette across problems, reflections, templates, code, and insights; results grouped by type, with snippets.

### Backlinks everywhere
Every entity page shows what links to it ("Used in 3 problems · 2 insights").

---

## 5. Import of existing data

- **Tracker:** I'll export the Google Sheet as CSV. Map the columns 1:1 to the tracker columns above. Date format is `DD.MM.YYYY` (also `D.MM.YYYY`). Rows with the same Name → one problem, multiple attempts. Unknown topics → create them.
- **Templates / insights:** paste Markdown (Appendices A and B). Seed the DB with the content from both appendices.

---

## 6. Content conventions (for seed data and any generated code)

- Python, readable, idiomatic; **no single-letter variable names** (`left/right`, `low/high`, not `l/r`).
- A template earns its place only if it covers a recurring pattern. One-off tricks go in insights or reflections.
- The **template ↔ insight boundary:** specific to one template → that template's Variations/Pitfalls. Cuts across templates (a decision rule, a convention, a Python mechanic, complexity reasoning) → an insight card. A personal lesson from one problem → the attempt's reflection, linking to a card if one exists.

---

## 7. Nightly CSV export

- A **GitHub Action** on a schedule (nightly) connects using a `SUPABASE_DB_URL` secret, runs `psql "\copy (select …) to 'exports/<table>.csv' csv header"` for every table (attempts exported **joined** with problem name and topic, so it reads like the sheet), and commits to the repo's `exports/` folder.
- This also serves as a versioned backup. (Supabase `pg_cron` can't write files, which is why it's an Action.)

---

## 8. Milestones & acceptance criteria

**M1: Tracker parity**
- Schema + RLS + topic seed migrated; magic-link login works for me only.
- The tracker table supports inline edit, colored chip selects with search, sort, filter, and add row (existing or new problem).
- CSV import of my sheet works; *Contains Duplicate* ends up as 1 problem with 2 attempts.

**M2: Knowledge**
- Template pages with fixed sections, multiple highlighted code examples, a copy button, and Markdown edit/preview.
- Insight cards with topic filter.
- Linking problems ↔ templates ↔ insights ↔ topics, with backlinks.
- Markdown import for templates and insights; Appendices A and B seeded.
- `Cmd+K` search finds e.g. "nonlocal" in insights and "popleft" inside code examples.

**M3: Review & export**
- Review page with redo/review due items and the insight recall flow plus intervals.
- The nightly GitHub Action commits CSVs.

---

## 9. Open questions (sensible defaults chosen; ask me if they matter)
- Tracker: imported once and lives in the tool from then on (default), or keep the Sheet as primary? → **Default: import once.**
- Review intervals: fixed `[1, 3, 7, 21, 60]` (default) vs SM-2. → **Default: fixed.**
- Single user only. → **Yes.**

---

# Appendix A: Seed templates (also the Markdown import format)

Format: `# <Template name>`, then `## <Section>` headings exactly as below. Code examples are `### <Example title>` followed by a fenced code block.

---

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

## Time Complexity
Number of calls × work per call. Tree traversal: each node once → O(n). Naive branching recursion: ~branching^depth calls, e.g. O(2^n) for naive Fibonacci.

## Space Complexity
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

## Time Complexity
Distinct states × work per state

## Space Complexity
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

## Time Complexity
O(n), assuming O(1) work per node (e.g. Subtree of Another Tree is O(m·n))

## Space Complexity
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

## Time Complexity
O(n)

## Space Complexity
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

---

# Appendix B: Seed insights (also the Markdown import format)

Format: `### <Title>`, then bullet fields `Topics`, `Rule`, `Why`, `Example`, `Trap`, `Links` (templates by name, problems by LeetCode number).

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
