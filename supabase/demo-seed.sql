-- Demo data (docs/specs/demo-mode.md). Defines public.reset_demo(): in one
-- transaction it deletes the demo user's rows and reinserts a hand-curated log
-- with dates relative to today. Safe to re-run; the demo user's id never changes.
--
-- Applied by scripts/seed-demo.ts (local and production) and nightly by the
-- demo-reset workflow. It is NOT a migration and NOT part of seed.sql.
-- The demo user itself (auth user + profiles.is_demo) is created by
-- scripts/seed-demo.ts; reset_demo() raises if there is none.
--
-- Dates are offsets from current_date, so the dashboard always looks alive:
-- recent attempts keep a streak going, and redo dates sit at -1, 0 and +3 days
-- (two overdue, one due today, upcoming ones further out).

drop function if exists public.reset_demo();

-- `demo_user` defaults to the (oldest) user flagged is_demo; tests pass their own.
create or replace function public.reset_demo(demo_user uuid default null) returns void
language plpgsql set search_path = '' as $$
declare
  uid uuid;
begin
  select user_id into uid from public.profiles
   where is_demo and (demo_user is null or user_id = demo_user)
   order by created_at limit 1;
  if uid is null then
    raise exception 'no demo user: run scripts/seed-demo.ts first';
  end if;

  -- Wipe the demo user's rows (links first: they have no FK to the entities).
  delete from public.links where user_id = uid;
  delete from public.attempts where user_id = uid;
  delete from public.code_examples where user_id = uid;
  delete from public.templates where user_id = uid;
  delete from public.patterns where user_id = uid;
  delete from public.problems where user_id = uid;

  update public.profiles set plan = 'lifetime' where user_id = uid;
  perform public.seed_topics_for_user(uid);

  -- Problems --------------------------------------------------------------
  insert into public.problems (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before)
  select uid, v.name, v.num,
         'https://leetcode.com/problems/' || trim(both '-' from lower(regexp_replace(v.name, '[^a-zA-Z0-9]+', '-', 'g'))) || '/',
         v.diff::public.difficulty, t.id, v.before
  from (values
    ('Two Sum',                                     1,   'Easy',   'Arrays & Hashing',  true),
    ('Contains Duplicate',                          217, 'Easy',   'Arrays & Hashing',  true),
    ('Valid Anagram',                               242, 'Easy',   'Arrays & Hashing',  true),
    ('Group Anagrams',                              49,  'Medium', 'Arrays & Hashing',  false),
    ('Top K Frequent Elements',                     347, 'Medium', 'Arrays & Hashing',  false),
    ('Longest Consecutive Sequence',                128, 'Medium', 'Arrays & Hashing',  false),
    ('Valid Palindrome',                            125, 'Easy',   'Two Pointers',      true),
    ('3Sum',                                        15,  'Medium', 'Two Pointers',      false),
    ('Container With Most Water',                   11,  'Medium', 'Two Pointers',      false),
    ('Best Time to Buy and Sell Stock',             121, 'Easy',   'Sliding Window',    true),
    ('Longest Substring Without Repeating Characters', 3, 'Medium', 'Sliding Window',   false),
    ('Minimum Window Substring',                    76,  'Hard',   'Sliding Window',    false),
    ('Valid Parentheses',                           20,  'Easy',   'Stack',             true),
    ('Min Stack',                                   155, 'Medium', 'Stack',             false),
    ('Daily Temperatures',                          739, 'Medium', 'Stack',             false),
    ('Binary Search',                               704, 'Easy',   'Binary Search',     true),
    ('Search a 2D Matrix',                          74,  'Medium', 'Binary Search',     false),
    ('Koko Eating Bananas',                         875, 'Medium', 'Binary Search',     false),
    ('Find Minimum in Rotated Sorted Array',        153, 'Medium', 'Binary Search',     false),
    ('Reverse Linked List',                         206, 'Easy',   'Linked List',       true),
    ('Linked List Cycle',                           141, 'Easy',   'Linked List',       true),
    ('Invert Binary Tree',                          226, 'Easy',   'Trees',             true),
    ('Maximum Depth of Binary Tree',                104, 'Easy',   'Trees',             true),
    ('Binary Tree Level Order Traversal',           102, 'Medium', 'Trees',             false),
    ('Validate Binary Search Tree',                 98,  'Medium', 'Trees',             false),
    ('Number of Islands',                           200, 'Medium', 'Graphs',            false),
    ('Kth Largest Element in an Array',             215, 'Medium', 'Heap / Prio Queue', false),
    ('Subsets',                                     78,  'Medium', 'Backtracking',      false),
    ('Climbing Stairs',                             70,  'Easy',   '1-D DP',            true),
    ('House Robber',                                198, 'Medium', '1-D DP',            false),
    ('Coin Change',                                 322, 'Medium', '1-D DP',            false)
  ) as v (name, num, diff, topic, before)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  -- Attempts: (problem, days ago, minutes, solved, redo in N days from today, reflection).
  -- The redo of a problem's last attempt drives the dashboard's Due panel.
  insert into public.attempts
    (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on, reflection, created_at, updated_at)
  select uid, p.id, current_date - v.ago, v.minutes, v.solved::public.solve_status,
         current_date + v.redo,
         v.reflection,
         (current_date - v.ago)::timestamptz + interval '12 hours',
         (current_date - v.ago)::timestamptz + interval '12 hours'
  from (values
    ('Two Sum',                  41, 14, 'With hints',     null::int, 'Brute force first. The jump is **one pass with a hash map**: store `value -> index`, look up `target - x`.'),
    ('Two Sum',                  20,  6, 'Yes',            null,      null),
    ('Contains Duplicate',       40,  5, 'Yes',            null,      null),
    ('Valid Anagram',            39,  7, 'Yes',            null,      'Counter comparison is enough; sorting is O(n log n).'),
    ('Group Anagrams',           36, 22, 'With hints',     null,      'Key idea: a canonical key per group. Sorted string works, a 26-count tuple is O(n·k).'),
    ('Group Anagrams',           15, 11, 'Yes',            14,        null),
    ('Top K Frequent Elements',  34, 25, 'With solutions', null,      'Bucket sort by frequency beats a heap here: O(n).'),
    ('Top K Frequent Elements',  12, 14, 'Yes',            -1,        null),
    ('Longest Consecutive Sequence', 30, 30, 'With solutions', null,  'Only start counting from numbers with no predecessor in the set. That makes it O(n).'),
    ('Longest Consecutive Sequence',  9, 16, 'With hints', 3,         null),
    ('Valid Palindrome',         38,  9, 'Yes',            null,      null),
    ('3Sum',                     33, 35, 'With solutions', null,      'Sort, fix one number, then **two pointers** on the rest. Skip duplicates at all three positions.'),
    ('3Sum',                     16, 20, 'With hints',     null,      null),
    ('3Sum',                      4, 13, 'Yes',            -1,        'Duplicates handling finally clicked: skip after using a value, not before.'),
    ('Container With Most Water',29, 18, 'With hints',     null,      'Move the shorter side inward: the width shrinks, so only a taller side can help.'),
    ('Container With Most Water',11,  9, 'Yes',            null,      null),
    ('Best Time to Buy and Sell Stock', 37, 8, 'Yes',      null,      null),
    ('Longest Substring Without Repeating Characters', 27, 24, 'With hints', null, 'Variable window: grow right, and shrink left while the window has a repeat.'),
    ('Longest Substring Without Repeating Characters',  8, 12, 'Yes',   0, null),
    ('Minimum Window Substring', 26, 48, 'No',             null,      'Too many moving parts: need counts, a `formed` counter and a clean shrink loop.'),
    ('Minimum Window Substring',  7, 33, 'With solutions', 0,         'Shrink the window **while valid**, record the best, then move on.'),
    ('Valid Parentheses',        35,  6, 'Yes',            null,      null),
    ('Min Stack',                28, 17, 'With hints',     null,      'Store `(value, current_min)` pairs so the minimum survives pops.'),
    ('Min Stack',                 6, 10, 'Yes',            null,      null),
    ('Daily Temperatures',       23, 21, 'With hints',     null,      'Monotonic decreasing stack of indices; pop while today is warmer.'),
    ('Daily Temperatures',        3, 12, 'Yes',            3,         null),
    ('Binary Search',            32,  8, 'Yes',            null,      null),
    ('Search a 2D Matrix',       25, 19, 'With hints',     null,      'Treat the matrix as one sorted list: `row = mid // cols`, `col = mid % cols`.'),
    ('Koko Eating Bananas',      22, 27, 'With solutions', null,      'Binary search **on the answer** (eating speed), with a feasibility check.'),
    ('Koko Eating Bananas',       5, 15, 'Yes',            -1,        null),
    ('Find Minimum in Rotated Sorted Array', 19, 23, 'With hints', null, 'Compare mid with the right end, not the left, to decide which half is sorted.'),
    ('Find Minimum in Rotated Sorted Array',  2, 11, 'Yes',   14,        null),
    ('Reverse Linked List',      31, 12, 'Yes',            null,      null),
    ('Linked List Cycle',        24,  9, 'Yes',            null,      'Floyd: slow and fast pointers meet inside the cycle.'),
    ('Invert Binary Tree',       30,  7, 'Yes',            null,      null),
    ('Maximum Depth of Binary Tree', 21, 6, 'Yes',         null,      'No helper needed: the given signature already fits the recursion.'),
    ('Binary Tree Level Order Traversal', 18, 26, 'With hints', null, 'BFS with a queue; snapshot `len(queue)` at the start of each level.'),
    ('Binary Tree Level Order Traversal',  1, 12, 'Yes',       7,     null),
    ('Validate Binary Search Tree', 14, 31, 'With solutions', null,   'Checking only the parent is wrong. Pass **(low, high)** bounds down.'),
    ('Validate Binary Search Tree',  0, 15, 'With hints',     5,      null),
    ('Number of Islands',        13, 28, 'With hints',     null,      'DFS flood-fill; mark visited by overwriting the cell.'),
    ('Number of Islands',         0, 14, 'Yes',            null,      null),
    ('Kth Largest Element in an Array', 10, 20, 'With hints', null,   'Min-heap of size k: the root is the answer.'),
    ('Subsets',                  17, 22, 'With solutions', null,      'Choose / skip recursion, or iterate and append each element to every existing subset.'),
    ('Subsets',                   1, 14, 'With hints',     3,         null),
    ('Climbing Stairs',          27,  7, 'Yes',            null,      null),
    ('House Robber',             12, 25, 'With hints',     null,      'State: best up to i-1 and i-2. `dp[i] = max(dp[i-1], dp[i-2] + x)`.'),
    ('House Robber',              2, 10, 'Yes',            20,        null),
    ('Coin Change',               9, 32, 'With solutions', null,      'Bottom-up over amounts; initialise with infinity, not zero.'),
    ('Coin Change',               0, 18, 'With hints',     -1,        null)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;

  -- Templates -------------------------------------------------------------
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
    ('Sliding Window (variable size)', 'Sliding Window',
     E'- "longest / shortest subarray or substring such that …"\n- A contiguous range with a constraint that can be checked incrementally\n- Array or string, all-positive numbers',
     E'- Two indices `left`, `right`\n- Hash map or counter for what is inside the window',
     'O(n): each index moves right at most once.',
     'O(k) for the window contents.',
     E'- Fixed size: shrink exactly when the window is longer than k\n- "At most K distinct": shrink while distinct > K\n- Minimum window: shrink while valid, record the best',
     E'- Update the answer **after** shrinking (longest) or **while valid** (shortest)\n- Negative numbers break the monotonic shrink logic'),
    ('Two Pointers (opposite ends)', 'Two Pointers',
     E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction',
     E'- Array or string, two indices',
     'O(n) after an optional O(n log n) sort.',
     'O(1) extra.',
     E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)',
     E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess'),
    ('Binary Search (on the answer)', 'Binary Search',
     E'- "Minimum X such that …" with a monotonic yes/no check\n- Sorted or rotated sorted input\n- n up to 10^9 or "minimise the maximum"',
     E'- Integers `lo`, `hi`; a feasibility function',
     'O(log range × cost of the check).',
     'O(1).',
     E'- Classic index search in a sorted array\n- Rotated array: compare mid with the right end\n- Search a 2D matrix as one flattened list',
     E'- Off-by-one in `lo`/`hi` updates: pick a loop invariant first\n- `mid = lo + (hi - lo) // 2` is safe in other languages'),
    ('Tree BFS (level-order)', 'Trees',
     E'- "Level by level", "right side view", "shortest path in an unweighted tree"\n- Anything asking for the depth or width of a level',
     E'- Queue (`collections.deque`)',
     'O(n): every node is enqueued once.',
     'O(w), the widest level.',
     E'- Zig-zag: reverse every other level\n- Multi-source BFS on grids (rotting oranges)',
     E'- Snapshot `len(queue)` before the level loop\n- `list.pop(0)` is O(n): use a deque')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, v.pos
  from (values
    ('Sliding Window (variable size)', 'Longest substring without repeating characters', 0,
     E'def longest_unique(s):\n    seen, left, best = {}, 0, 0\n    for right, ch in enumerate(s):\n        if ch in seen and seen[ch] >= left:\n            left = seen[ch] + 1          # shrink past the repeat\n        seen[ch] = right\n        best = max(best, right - left + 1)\n    return best'),
    ('Two Pointers (opposite ends)', '3Sum', 0,
     E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out'),
    ('Binary Search (on the answer)', 'Koko eating bananas', 0,
     E'def min_speed(piles, hours):\n    lo, hi = 1, max(piles)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower\n            hi = mid\n        else:\n            lo = mid + 1\n    return lo'),
    ('Tree BFS (level-order)', 'Level by level', 0,
     E'from collections import deque\n\ndef level_order(root):\n    if not root:\n        return []\n    out, queue = [], deque([root])\n    while queue:\n        level = []\n        for _ in range(len(queue)):      # snapshot the level size\n            node = queue.popleft()\n            level.append(node.val)\n            if node.left:\n                queue.append(node.left)\n            if node.right:\n                queue.append(node.right)\n        out.append(level)\n    return out')
  ) as v (template, title, pos, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns --------------------------------------------------------------
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Sorted input hints at two pointers or binary search', 'Choosing a technique',
     'If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.',
     'Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.',
     '3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.',
     'Sorting destroys original indices (Two Sum asks for indices): use a hash map there.'),
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window',
     'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.',
     'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.',
     'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).',
     'Updating in the wrong place gives answers that are off by one element and pass the samples.'),
    (uid, 'Binary search on the answer', 'Binary search',
     'If you can write `feasible(x)` that is monotonic in x, binary search the smallest (or largest) x that works.',
     'The search space is the answer range, not the input array.',
     'Koko Eating Bananas: feasible(speed) = total hours <= h.',
     'A non-monotonic check silently returns a wrong answer; test it on both ends first.'),
    (uid, 'Monotonic stack: pop while the new value beats the top', 'Stack',
     'Keep a stack of candidates in sorted order; each new element pops everything it dominates and resolves them.',
     'Each index is pushed and popped once, so the whole scan is O(n) even though there is a loop inside the loop.',
     'Daily Temperatures: store indices, pop while today is warmer, answer = today - popped index.',
     'Store indices, not values, whenever the answer needs a distance.'),
    (uid, 'Matrix or graph traversal: mark visited when you push', 'Graphs',
     'Mark a cell visited when it is added to the stack or queue, not when it is popped.',
     'Otherwise the same cell is queued many times and BFS becomes exponential in the worst case.',
     'Number of Islands: overwrite the cell with a sentinel as soon as it is discovered.',
     'Mutating the input is fine in interviews if you say so; otherwise keep a `seen` set.'),
    (uid, 'Two states beat a full table in 1-D DP', '1-D DP',
     'If dp[i] only needs dp[i-1] and dp[i-2], keep two variables instead of an array.',
     'Space drops from O(n) to O(1) and the recurrence stays readable.',
     'House Robber, Climbing Stairs.',
     'Write the array version first; compress only once it passes.');

  -- Links: problem <-> template, template <-> topic, pattern <-> template/problem.
  -- Resolved by name; the trigger normalises the order of each pair.
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
    ('problem', 'Longest Substring Without Repeating Characters', 'template', 'Sliding Window (variable size)'),
    ('problem', 'Minimum Window Substring', 'template', 'Sliding Window (variable size)'),
    ('problem', 'Best Time to Buy and Sell Stock', 'template', 'Sliding Window (variable size)'),
    ('problem', '3Sum', 'template', 'Two Pointers (opposite ends)'),
    ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
    ('problem', 'Container With Most Water', 'template', 'Two Pointers (opposite ends)'),
    ('problem', 'Binary Search', 'template', 'Binary Search (on the answer)'),
    ('problem', 'Koko Eating Bananas', 'template', 'Binary Search (on the answer)'),
    ('problem', 'Search a 2D Matrix', 'template', 'Binary Search (on the answer)'),
    ('problem', 'Find Minimum in Rotated Sorted Array', 'template', 'Binary Search (on the answer)'),
    ('problem', 'Binary Tree Level Order Traversal', 'template', 'Tree BFS (level-order)'),
    ('problem', 'Number of Islands', 'template', 'Tree BFS (level-order)'),
    ('template', 'Sliding Window (variable size)', 'topic', 'Sliding Window'),
    ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
    ('template', 'Binary Search (on the answer)', 'topic', 'Binary Search'),
    ('template', 'Tree BFS (level-order)', 'topic', 'Trees'),
    ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Two Pointers (opposite ends)'),
    ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Binary Search (on the answer)'),
    ('pattern', 'Longest vs shortest window: where the update goes', 'template', 'Sliding Window (variable size)'),
    ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Minimum Window Substring'),
    ('pattern', 'Binary search on the answer', 'template', 'Binary Search (on the answer)'),
    ('pattern', 'Binary search on the answer', 'problem', 'Koko Eating Bananas'),
    ('pattern', 'Monotonic stack: pop while the new value beats the top', 'problem', 'Daily Temperatures'),
    ('pattern', 'Monotonic stack: pop while the new value beats the top', 'topic', 'Stack'),
    ('pattern', 'Matrix or graph traversal: mark visited when you push', 'problem', 'Number of Islands'),
    ('pattern', 'Matrix or graph traversal: mark visited when you push', 'template', 'Tree BFS (level-order)'),
    ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'House Robber'),
    ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'Climbing Stairs'),
    ('problem', 'Two Sum', 'topic', 'Arrays & Hashing'),
    ('problem', 'Top K Frequent Elements', 'problem', 'Kth Largest Element in an Array'),
    ('problem', 'Subsets', 'topic', 'Backtracking'),
    ('problem', 'Coin Change', 'problem', 'House Robber')
  ) as v (ka, na, kb, nb)
  join (
    select 'problem'::public.entity_kind as k, id, name from public.problems where user_id = uid
    union all select 'template', id, name from public.templates where user_id = uid
    union all select 'pattern', id, title from public.patterns where user_id = uid
    union all select 'topic', id, name from public.topics where user_id = uid
  ) a on a.k = v.ka::public.entity_kind and a.name = v.na
  join (
    select 'problem'::public.entity_kind as k, id, name from public.problems where user_id = uid
    union all select 'template', id, name from public.templates where user_id = uid
    union all select 'pattern', id, title from public.patterns where user_id = uid
    union all select 'topic', id, name from public.topics where user_id = uid
  ) b on b.k = v.kb::public.entity_kind and b.name = v.nb
  on conflict do nothing;
end;
$$;

-- Only the service role and postgres may run it.
revoke execute on function public.reset_demo(uuid) from public, anon, authenticated;
