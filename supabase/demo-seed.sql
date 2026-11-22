-- Demo data (docs/specs/demo-mode.md). Defines public.reset_demo(): in one
-- transaction it deletes the demo user's rows and reinserts a believable log
-- with dates relative to today. Safe to re-run; the demo user's id never changes.
--
-- The Problems and Attempts between the GENERATED markers come from a seeded,
-- deterministic generator (scripts/lib/seed, profile DEMO_PROFILE): a data-minded
-- PM who practised for months (active phase ~4 months ago, a quiet stretch, a
-- recent block, a few unsolved and a few own problems). Edit the profile and run
-- `pnpm seed:generate`, never the block. Templates, patterns and links are hand-written.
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

  -- Problems and Attempts (generated from scripts/lib/seed/profiles.ts: `pnpm seed:generate`).
  -- The redo of a problem's last attempt drives the dashboard's Due panel.
-- BEGIN GENERATED demo (pnpm seed:generate; do not edit by hand)
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', false, 142),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', false, 142),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', false, 139),
      ('Dedupe leads by email and domain', null::int, null::text, 'Easy', 'Arrays & Hashing', false, 135),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', false, 135),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 134),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', false, 133),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', false, 133),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', false, 129),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', true, 128),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', false, 127),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 127),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', false, 126),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', false, 123),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', false, 123),
      ('Longest Repeating Character Replacement', 424, 'https://leetcode.com/problems/longest-repeating-character-replacement/', 'Medium', 'Sliding Window', false, 122),
      ('Product of Array Except Self', 238, 'https://leetcode.com/problems/product-of-array-except-self/', 'Medium', 'Arrays & Hashing', false, 118),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', false, 117),
      ('Minimum Window Substring', 76, 'https://leetcode.com/problems/minimum-window-substring/', 'Hard', 'Sliding Window', false, 117),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', false, 114),
      ('Find Minimum in Rotated Sorted Array', 153, 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/', 'Medium', 'Binary Search', false, 110),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', false, 110),
      ('Longest Consecutive Sequence', 128, 'https://leetcode.com/problems/longest-consecutive-sequence/', 'Medium', 'Arrays & Hashing', false, 109),
      ('Rank churn reasons by frequency', null::int, null::text, 'Medium', 'Arrays & Hashing', false, 108),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', false, 92),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', false, 84),
      ('Merge Two Sorted Lists', 21, 'https://leetcode.com/problems/merge-two-sorted-lists/', 'Easy', 'Linked List', false, 76),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', false, 44),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', false, 44),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', false, 42),
      ('Diameter of Binary Tree', 543, 'https://leetcode.com/problems/diameter-of-binary-tree/', 'Easy', 'Trees', false, 41),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', false, 41),
      ('Balanced Binary Tree', 110, 'https://leetcode.com/problems/balanced-binary-tree/', 'Easy', 'Trees', false, 39),
      ('Binary Tree Right Side View', 199, 'https://leetcode.com/problems/binary-tree-right-side-view/', 'Medium', 'Trees', false, 38),
      ('Top 5 features by weekly active users', null::int, null::text, 'Easy', 'Heap / Prio Queue', false, 38),
      ('Kth Largest Element in a Stream', 703, 'https://leetcode.com/problems/kth-largest-element-in-a-stream/', 'Easy', 'Heap / Prio Queue', false, 37),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', false, 36),
      ('K Closest Points to Origin', 973, 'https://leetcode.com/problems/k-closest-points-to-origin/', 'Medium', 'Heap / Prio Queue', false, 33),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', false, 33),
      ('Permutations', 46, 'https://leetcode.com/problems/permutations/', 'Medium', 'Backtracking', false, 32),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', false, 30),
      ('Rate limiter for the invite API', null::int, null::text, 'Medium', 'Sliding Window', false, 30),
      ('Rotting Oranges', 994, 'https://leetcode.com/problems/rotting-oranges/', 'Medium', 'Graphs', false, 25),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', false, 23),
      ('Pacific Atlantic Water Flow', 417, 'https://leetcode.com/problems/pacific-atlantic-water-flow/', 'Medium', 'Graphs', false, 19),
      ('Word Ladder', 127, 'https://leetcode.com/problems/word-ladder/', 'Hard', 'Graphs', false, 19),
      ('Resolve feature-flag dependencies', null::int, null::text, 'Medium', 'Graphs', false, 18),
      ('Climbing Stairs', 70, 'https://leetcode.com/problems/climbing-stairs/', 'Easy', '1-D DP', false, 17),
      ('House Robber', 198, 'https://leetcode.com/problems/house-robber/', 'Medium', '1-D DP', false, 17),
      ('Coin Change', 322, 'https://leetcode.com/problems/coin-change/', 'Medium', '1-D DP', false, 15),
      ('Longest Increasing Subsequence', 300, 'https://leetcode.com/problems/longest-increasing-subsequence/', 'Medium', '1-D DP', false, 12),
      ('Meeting Rooms', 252, 'https://leetcode.com/problems/meeting-rooms/', 'Easy', 'Intervals', false, 12),
      ('Merge Intervals', 56, 'https://leetcode.com/problems/merge-intervals/', 'Medium', 'Intervals', false, 11),
      ('Merge overlapping experiment windows', null::int, null::text, 'Medium', 'Intervals', false, 8),
      ('Jump Game', 55, 'https://leetcode.com/problems/jump-game/', 'Medium', 'Greedy', false, 5),
      ('Maximum Subarray', 53, 'https://leetcode.com/problems/maximum-subarray/', 'Medium', 'Greedy', false, 5),
      ('Cohort retention in a rolling 7-day window', null::int, null::text, 'Medium', 'Sliding Window', false, 3),
      ('Longest daily activity streak', null::int, null::text, 'Easy', 'Arrays & Hashing', false, 2),
      ('Merge k Sorted Lists', 23, 'https://leetcode.com/problems/merge-k-sorted-lists/', 'Hard', 'Linked List', false, 2),
      ('Find Median from Data Stream', 295, 'https://leetcode.com/problems/find-median-from-data-stream/', 'Hard', 'Heap / Prio Queue', false, 1),
      ('Binary Tree Maximum Path Sum', 124, 'https://leetcode.com/problems/binary-tree-maximum-path-sum/', 'Hard', 'Trees', false, 0)
  ) as v (name, num, url, diff, topic, before, created)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  -- Attempts (generated): problem, days ago, minutes, outcome, redo in N days, reflection
  insert into public.attempts
    (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on, reflection, created_at, updated_at)
  select uid, p.id, current_date - v.ago, v.minutes, v.solved::public.solve_status,
         current_date + v.redo, v.reflection,
         (current_date - v.ago)::timestamptz + interval '12 hours',
         (current_date - v.ago)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 142, 25, 'With solutions', null::int, 'Too many moving parts for me right now. Writing the invariant down helped.'),
      ('Valid Anagram', 142, 13, 'With hints', null::int, 'I kept solving the wrong subproblem. Re-reading the question helped.'),
      ('Two Sum', 139, 8, 'Yes', null::int, 'Brute force first. The jump is **one pass with a hash map**: store `value -> index`, look up `target - x`.'),
      ('Dedupe leads by email and domain', 135, 14, 'With hints', null::int, 'Same as Contains Duplicate, but the key is a normalised email. Lowercase and strip `+tags` first.'),
      ('Valid Palindrome', 135, 9, 'No', null::int, 'Got lost in the edge cases. Need a cleaner way to think about this.'),
      ('Group Anagrams', 134, 33, 'Yes', null::int, 'Key idea: a canonical key per group. Sorted string works, a 26-count tuple is O(n·k).'),
      ('Top K Frequent Elements', 133, 26, 'Yes', null::int, 'Bucket sort by frequency beats a heap here: O(n).'),
      ('Two Sum II - Input Array Is Sorted', 133, 25, 'With hints', null::int, null::text),
      ('Best Time to Buy and Sell Stock', 129, 22, 'With hints', null::int, 'Got it after sketching the first three steps on paper.'),
      ('Valid Parentheses', 128, 12, 'Yes', null::int, null::text),
      ('3Sum', 127, 26, 'With hints', null::int, 'Sort, fix one number, then **two pointers** on the rest. Skip duplicates at all three positions.'),
      ('Longest Substring Without Repeating Characters', 127, 32, 'Yes', null::int, null::text),
      ('Container With Most Water', 126, 33, 'Yes', null::int, null::text),
      ('Binary Search', 123, 22, 'With hints', null::int, 'Should have asked the clarifying question about sorted input earlier.'),
      ('Min Stack', 123, 31, 'Yes', null::int, 'Store `(value, current_min)` pairs so the minimum survives pops.'),
      ('Longest Repeating Character Replacement', 122, 38, 'Yes', null::int, null::text),
      ('Product of Array Except Self', 118, 41, 'With hints', null::int, 'Brute force was easy; getting from O(n^2) to O(n) needed a nudge.'),
      ('Daily Temperatures', 117, 30, 'Yes', null::int, 'Monotonic decreasing stack of indices; pop while today is warmer.'),
      ('Minimum Window Substring', 117, 50, 'No', null::int, 'Too many moving parts: need counts, a `formed` counter and a clean shrink loop.'),
      ('Search a 2D Matrix', 114, 41, 'With solutions', null::int, 'Treat the matrix as one sorted list: `row = mid // cols`, `col = mid % cols`.'),
      ('Contains Duplicate', 110, 6, 'With hints', null::int, 'Solved it without peeking at my notes this time.'),
      ('Find Minimum in Rotated Sorted Array', 110, 34, 'Yes', null::int, 'Compare mid with the right end, not the left, to decide which half is sorted.'),
      ('Koko Eating Bananas', 110, 19, 'With hints', null::int, 'Binary search **on the answer** (eating speed), with a feasibility check.'),
      ('Valid Anagram', 110, 13, 'Yes', null::int, null::text),
      ('Valid Palindrome', 110, 7, 'With solutions', null::int, 'Second time, much smoother. Remembered the key insight.'),
      ('Longest Consecutive Sequence', 109, 39, 'With solutions', null::int, 'Only start counting from numbers with no predecessor in the set. That makes it O(n).'),
      ('3Sum', 108, 15, 'Yes', null::int, 'Better, still shaky on the edge cases.'),
      ('Best Time to Buy and Sell Stock', 108, 9, 'Yes', null::int, null::text),
      ('Binary Search', 108, 13, 'Yes', null::int, 'Cleaner solution than my first one. Variable names finally make sense.'),
      ('Longest Repeating Character Replacement', 108, 11, 'Yes', null::int, null::text),
      ('Product of Array Except Self', 108, 24, 'Yes', null::int, null::text),
      ('Rank churn reasons by frequency', 108, 29, 'Yes', null::int, null::text),
      ('Two Sum II - Input Array Is Sorted', 108, 22, 'Yes', null::int, 'Faster than last time, but I forgot the base case first.'),
      ('Contains Duplicate', 92, 8, 'Yes', null::int, null::text),
      ('Minimum Window Substring', 92, 35, 'No', null::int, 'Grow right, shrink left while the window is invalid.'),
      ('Reverse Linked List', 92, 10, 'Yes', null::int, 'Knew the pattern as soon as I read the constraints.'),
      ('Search a 2D Matrix', 92, 19, 'With hints', null::int, 'Recognised it as the same pattern straight away.'),
      ('Linked List Cycle', 84, 11, 'Yes', null::int, 'Floyd: slow and fast pointers meet inside the cycle.'),
      ('Longest Consecutive Sequence', 84, 28, 'With hints', null::int, 'Wrote it from scratch. Fewer bugs than last time.'),
      ('Rank churn reasons by frequency', 84, 19, 'Yes', null::int, null::text),
      ('Find Minimum in Rotated Sorted Array', 76, 13, 'Yes', null::int, 'Easy to over-think. The simple version was right.'),
      ('Merge Two Sorted Lists', 76, 7, 'Yes', null::int, null::text),
      ('Search a 2D Matrix', 76, 11, 'Yes', null::int, null::text),
      ('Invert Binary Tree', 44, 10, 'Yes', null::int, null::text),
      ('Longest Consecutive Sequence', 44, 22, 'Yes', null::int, null::text),
      ('Maximum Depth of Binary Tree', 44, 8, 'Yes', null::int, 'No helper needed: the given signature already fits the recursion.'),
      ('Binary Tree Level Order Traversal', 42, 41, 'With solutions', null::int, 'BFS with a queue; snapshot `len(queue)` at the start of each level.'),
      ('Diameter of Binary Tree', 41, 16, 'Yes', null::int, null::text),
      ('Validate Binary Search Tree', 41, 37, 'Yes', null::int, 'Checking only the parent is wrong. Pass **(low, high)** bounds down.'),
      ('Balanced Binary Tree', 39, 13, 'With solutions', null::int, null::text),
      ('Binary Tree Right Side View', 38, 20, 'Yes', null::int, 'Finished with time to spare. Complexity: O(n) time, O(n) space.'),
      ('Top 5 features by weekly active users', 38, 9, 'Yes', null::int, 'Min-heap of size 5 instead of sorting every feature. `heapq.nlargest` is the same idea.'),
      ('Kth Largest Element in a Stream', 37, 19, 'With hints', null::int, 'Messy first version. Cleaned it up after it passed.'),
      ('Kth Largest Element in an Array', 36, 25, 'Yes', null::int, 'Min-heap of size k: the root is the answer.'),
      ('K Closest Points to Origin', 33, 34, 'With hints', null::int, 'Heap push/pop is O(log n); sorting everything was overkill.'),
      ('Subsets', 33, 31, 'With hints', null::int, 'Choose / skip recursion, or iterate and append each element to every existing subset.'),
      ('Permutations', 32, 35, 'With solutions', null::int, 'Choose, explore, un-choose. Forgetting to undo the choice breaks everything.'),
      ('Number of Islands', 30, 34, 'With hints', null::int, 'DFS flood-fill; mark visited by overwriting the cell.'),
      ('Rate limiter for the invite API', 30, 25, 'With hints', null::int, 'Fixed window lets a burst through at the boundary. A sliding window of timestamps (deque) fixes it.'),
      ('Permutations', 25, 24, 'With hints', null::int, 'I remembered the idea but not the details; reconstructing it was good practice.'),
      ('Rotting Oranges', 25, 34, 'With solutions', null::int, 'Read the editorial. The key insight was not obvious from the statement.'),
      ('Course Schedule', 23, 25, 'No', null::int, 'Topological order: track in-degrees, process zeros.'),
      ('Balanced Binary Tree', 18, 14, 'With hints', null::int, 'Close to a good solution but missed a duplicate-handling case.'),
      ('Binary Tree Level Order Traversal', 18, 29, 'With hints', null::int, 'Needed the hint to see what to keep in the map.'),
      ('Resolve feature-flag dependencies', 18, 41, 'With hints', null::int, 'Course Schedule in disguise: flags are nodes, ''requires'' are edges. Cycle means a bad config.'),
      ('Climbing Stairs', 17, 13, 'With hints', null::int, null::text),
      ('House Robber', 17, 37, 'Yes', null::int, 'State: best up to i-1 and i-2. `dp[i] = max(dp[i-1], dp[i-2] + x)`.'),
      ('Rate limiter for the invite API', 17, 12, 'Yes', null::int, null::text),
      ('Coin Change', 15, 43, 'With hints', 4, 'Bottom-up over amounts; initialise with infinity, not zero.'),
      ('Longest Increasing Subsequence', 12, 25, 'No', null::int, 'Confused the problem with a similar one and went down the wrong path.'),
      ('Meeting Rooms', 12, 20, 'With hints', null::int, 'Had the right idea but the off-by-one in the loop bounds cost me twenty minutes.'),
      ('Kth Largest Element in a Stream', 11, 6, 'Yes', null::int, null::text),
      ('Merge Intervals', 11, 21, 'Yes', null::int, null::text),
      ('Merge overlapping experiment windows', 8, 46, 'With solutions', null::int, 'Merge Intervals again. Sort by start, then extend the last window while they overlap.'),
      ('Permutations', 8, 14, 'Yes', null::int, null::text),
      ('Resolve feature-flag dependencies', 8, 13, 'Yes', null::int, null::text),
      ('Course Schedule', 5, 14, 'With hints', null::int, null::text),
      ('Jump Game', 5, 27, 'Yes', null::int, null::text),
      ('K Closest Points to Origin', 5, 22, 'Yes', null::int, null::text),
      ('Maximum Subarray', 5, 36, 'Yes', null::int, null::text),
      ('Cohort retention in a rolling 7-day window', 3, 38, 'Yes', null::int, null::text),
      ('Rotting Oranges', 3, 29, 'With hints', null::int, 'Stuck for ten minutes, then a hint about the data structure unlocked it.'),
      ('Longest daily activity streak', 2, 14, 'Yes', null::int, 'Longest Consecutive Sequence with dates: only start counting at a day with no predecessor.'),
      ('Merge k Sorted Lists', 2, 67, 'With hints', null::int, null::text),
      ('Find Median from Data Stream', 1, 50, 'No', null::int, 'A min-heap of size k keeps the k largest; the root is the answer.'),
      ('Binary Tree Maximum Path Sum', 0, 50, 'No', 0, 'Record uses both sides (a path may bend here); return uses one side. I keep mixing them up.'),
      ('Longest Increasing Subsequence', 0, 18, 'No', null::int, 'Needs a technique I haven''t learned yet.'),
      ('Meeting Rooms', 0, 8, 'Yes', null::int, null::text),
      ('Merge overlapping experiment windows', 0, 16, 'With hints', null::int, 'Peeked at the first line of the hint, then it clicked.')
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
-- END GENERATED demo (pnpm seed:generate; do not edit by hand)

  -- The default Hash Map Template and Pattern every user gets (see migration 20261202000000).
  perform public.seed_default_knowledge_for_user(uid);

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
     E'- Snapshot `len(queue)` before the level loop\n- `list.pop(0)` is O(n): use a deque'),
    ('Intervals (sort, then sweep)', 'Intervals',
     E'- "Merge", "insert", "overlap", "meeting rooms", "calendar"\n- Ranges of time or numbers given as `[start, end]` pairs',
     E'- The list itself, sorted by start\n- Min-heap of end times for "how many at once"',
     'O(n log n), dominated by the sort.',
     'O(n) for the output.',
     E'- Merge: extend the last interval while the next one starts before it ends\n- Meeting Rooms II: heap of end times, or sort starts and ends separately',
     E'- Sort by **start**, then compare with the previous **end**\n- Touching intervals (`[1,2]`, `[2,3]`): decide whether they overlap')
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
     E'from collections import deque\n\ndef level_order(root):\n    if not root:\n        return []\n    out, queue = [], deque([root])\n    while queue:\n        level = []\n        for _ in range(len(queue)):      # snapshot the level size\n            node = queue.popleft()\n            level.append(node.val)\n            if node.left:\n                queue.append(node.left)\n            if node.right:\n                queue.append(node.right)\n        out.append(level)\n    return out'),
    ('Intervals (sort, then sweep)', 'Merge intervals', 0,
     E'def merge(intervals):\n    intervals.sort(key=lambda iv: iv[0])\n    out = []\n    for start, end in intervals:\n        if out and start <= out[-1][1]:      # overlaps the last one\n            out[-1][1] = max(out[-1][1], end)\n        else:\n            out.append([start, end])\n    return out')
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
     'Write the array version first; compress only once it passes.'),
    (uid, 'Overlap questions start with a sort by start time', 'Choosing a technique',
     'For anything about overlapping ranges, sort by start first; then one sweep comparing each start with the previous end is enough.',
     'Once sorted, overlaps can only happen between neighbours, so no pair needs to be compared twice.',
     'Merge Intervals, Meeting Rooms, and the experiment-window merge from work.',
     'Sorting by end time is a different (greedy) problem: check what the question maximises.');

  -- Links: problem <-> template, template <-> topic, pattern <-> template/problem/topic
  -- (every demo Pattern links a Topic, so the Patterns page has no "No topic" section).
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
    ('pattern', 'Sorted input hints at two pointers or binary search', 'topic', 'Two Pointers'),
    ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
    ('pattern', 'Binary search on the answer', 'topic', 'Binary Search'),
    ('pattern', 'Matrix or graph traversal: mark visited when you push', 'topic', 'Graphs'),
    ('pattern', 'Two states beat a full table in 1-D DP', 'topic', '1-D DP'),
    ('pattern', 'Overlap questions start with a sort by start time', 'topic', 'Intervals'),
    ('pattern', 'Matrix or graph traversal: mark visited when you push', 'problem', 'Number of Islands'),
    ('pattern', 'Matrix or graph traversal: mark visited when you push', 'template', 'Tree BFS (level-order)'),
    ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'House Robber'),
    ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'Climbing Stairs'),
    ('problem', 'Two Sum', 'template', 'Hash Map'),
    ('problem', 'Group Anagrams', 'template', 'Hash Map'),
    ('problem', 'Dedupe leads by email and domain', 'template', 'Hash Map'),
    ('problem', 'Longest Consecutive Sequence', 'template', 'Hash Map'),
    ('problem', 'Longest daily activity streak', 'template', 'Hash Map'),
    ('template', 'Hash Map', 'topic', 'Arrays & Hashing'),
    ('problem', 'Rate limiter for the invite API', 'template', 'Sliding Window (variable size)'),
    ('problem', 'Cohort retention in a rolling 7-day window', 'template', 'Sliding Window (variable size)'),
    ('problem', 'Merge Intervals', 'template', 'Intervals (sort, then sweep)'),
    ('problem', 'Meeting Rooms', 'template', 'Intervals (sort, then sweep)'),
    ('problem', 'Merge overlapping experiment windows', 'template', 'Intervals (sort, then sweep)'),
    ('template', 'Intervals (sort, then sweep)', 'topic', 'Intervals'),
    ('pattern', 'Overlap questions start with a sort by start time', 'template', 'Intervals (sort, then sweep)'),
    ('pattern', 'Overlap questions start with a sort by start time', 'problem', 'Merge Intervals'),
    ('problem', 'Resolve feature-flag dependencies', 'problem', 'Course Schedule'),
    ('problem', 'Top 5 features by weekly active users', 'problem', 'Kth Largest Element in an Array'),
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
