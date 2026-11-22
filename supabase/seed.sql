-- Local development only. Runs on `supabase db reset` against the local stack
-- (config.toml [db.seed]); `supabase db push` to the hosted project applies
-- migrations only and never runs this file.
--
-- Test personas for the "Dev sign-in" form (NEXT_PUBLIC_DEV_LOGIN=true), one per
-- Plan state. They share the password `leetlog-dev-password`, have no Stripe ids.
--
--   email                Plan             Problems
--   fiona@leetlog.test   Free              9
--   frank@leetlog.test   Free             20  (exactly at the Problem limit)
--   peter@leetlog.test   Pro              38
--   lulu@leetlog.test    Lifetime         47
--   larry@leetlog.test   Free (was Pro)   31  (Lapsed: over the limit, no recent activity)
--   emil@leetlog.test    Free              0  (no Problems; see below)
--
-- The Problems and Attempts of every persona come from a seeded, deterministic
-- generator (scripts/lib/seed/profiles.ts; run `pnpm seed:generate` after changing
-- it, never edit the GENERATED blocks below). Real LeetCode problems plus a few of
-- the persona's own, believable times, outcomes and reflections, dates as days
-- before today. A unit test fails if this file drifts from the generator.
--
-- Every new user gets a first-run sample Problem and one default Template and
-- one default Pattern ("Hash Map") from the sign-up trigger. The loop below deletes
-- the sample Problem so the counts above hold; the defaults stay, so EVERY persona
-- (Emil included) has exactly one Template and one Pattern. The other personas hold
-- nothing else there (the full library is a separate package; the demo has more).
--
-- Emil Empty is the way to see the empty tracker and dashboard. For the fully empty
-- Templates and Patterns pages, sign in as Emil and delete the two defaults (they do
-- not come back), or sign up a fresh user to see the first-run sample.
--
-- Keep src/lib/dev-personas.ts in sync with this list (a test checks it).
-- Topics and the (Free) profile row are created per user by the
-- on_auth_user_created trigger.

do $seed$
declare
  persona record;
  uid uuid;
begin
  for persona in
    select * from (values
      ('d0000000-0000-4000-8000-000000000001'::uuid, 'fiona@leetlog.test', 'Fiona Free',    'free'),
      ('d0000000-0000-4000-8000-000000000002'::uuid, 'frank@leetlog.test', 'Frank Full',    'free'),
      ('d0000000-0000-4000-8000-000000000003'::uuid, 'peter@leetlog.test', 'Peter Pro',     'pro'),
      ('d0000000-0000-4000-8000-000000000004'::uuid, 'lulu@leetlog.test',  'Lulu Lifetime', 'lifetime'),
      ('d0000000-0000-4000-8000-000000000005'::uuid, 'larry@leetlog.test', 'Larry Lapsed',  'free'),
      ('d0000000-0000-4000-8000-000000000006'::uuid, 'emil@leetlog.test',  'Emil Empty',    'free')
    ) as p (id, email, name, plan)
  loop
    uid := persona.id;

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      persona.email,
      extensions.crypt('leetlog-dev-password', extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}',
      jsonb_build_object('name', persona.name), now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid, 'email', persona.email, 'email_verified', true),
      'email', now(), now(), now()
    );

    -- Drop the first-run sample Problem (and its Attempt, by cascade).
    delete from public.problems where user_id = uid;

    update public.profiles set plan = persona.plan where user_id = uid;
  end loop;
end
$seed$;

-- This seed runs as postgres, which the Problem limit trigger exempts
-- (see migration 20261123000000_problem_limit.sql), so Larry can be Free
-- with 31 Problems, exactly the state a Lapse produces.

-- BEGIN GENERATED fiona@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000001';
begin
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', false, 19),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', false, 19),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', false, 13),
      ('Check if two CSV columns hold the same values', null::int, null::text, 'Easy', 'Arrays & Hashing', false, 7),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', false, 6),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', true, 6),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', false, 3),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 2),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 0)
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
      ('Contains Duplicate', 19, 14, 'Yes', null::int, 'Easy to over-think. The simple version was right.'),
      ('Two Sum', 19, 17, 'With hints', null::int, 'A dict beats re-scanning: trade memory for a lookup.'),
      ('Valid Anagram', 13, 10, 'Yes', null::int, null::text),
      ('Check if two CSV columns hold the same values', 7, 7, 'Yes', null::int, 'Tested two small cases by hand before submitting. Passed first try.'),
      ('Best Time to Buy and Sell Stock', 6, 10, 'Yes', null::int, null::text),
      ('Valid Palindrome', 6, 15, 'Yes', null::int, 'Sort first, then move the pointer that can only improve the answer.'),
      ('Valid Parentheses', 3, 16, 'Yes', null::int, 'Push indices, not values, when the answer needs distance.'),
      ('Group Anagrams', 2, 18, 'Yes', null::int, null::text),
      ('Best Time to Buy and Sell Stock', 0, 6, 'Yes', null::int, null::text),
      ('Check if two CSV columns hold the same values', 0, 6, 'Yes', null::int, null::text),
      ('Longest Substring Without Repeating Characters', 0, 26, 'With hints', null::int, 'Grow right, shrink left while the window is invalid.'),
      ('Two Sum', 0, 8, 'Yes', null::int, null::text)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
end
$persona$;
-- END GENERATED fiona@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED frank@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000002';
begin
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', false, 65),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', false, 65),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', true, 59),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 48),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', false, 46),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', false, 46),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', false, 43),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', false, 36),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', false, 31),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', false, 31),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 27),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', false, 21),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', false, 19),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', false, 19),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', false, 17),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', false, 11),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', false, 3),
      ('Merge two sorted event logs', null::int, null::text, 'Easy', 'Two Pointers', true, 3),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', false, 1),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', false, 0)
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
      ('Contains Duplicate', 65, 16, 'Yes', null::int, null::text),
      ('Valid Anagram', 65, 18, 'With solutions', null::int, 'Counting first and deciding second keeps the logic simple.'),
      ('Two Sum', 59, 11, 'Yes', null::int, null::text),
      ('Valid Anagram', 59, 7, 'Yes', null::int, 'Edge cases (empty input, single element) caught before running.'),
      ('Group Anagrams', 48, 40, 'No', null::int, 'A dict beats re-scanning: trade memory for a lookup.'),
      ('Two Sum', 48, 11, 'Yes', null::int, null::text),
      ('Top K Frequent Elements', 46, 22, 'Yes', null::int, 'Key idea: a canonical key per group.'),
      ('Valid Palindrome', 46, 7, 'Yes', null::int, null::text),
      ('Two Sum II - Input Array Is Sorted', 43, 36, 'No', null::int, 'Gave up on this one. Will read the solution and come back.'),
      ('3Sum', 36, 31, 'No', null::int, 'Confused the problem with a similar one and went down the wrong path.'),
      ('Group Anagrams', 36, 32, 'With solutions', null::int, 'Second time, much smoother. Remembered the key insight.'),
      ('Best Time to Buy and Sell Stock', 31, 11, 'With solutions', null::int, 'I wouldn''t have found this in an interview. Redo in a few weeks.'),
      ('Container With Most Water', 31, 30, 'Yes', null::int, null::text),
      ('Two Sum II - Input Array Is Sorted', 31, 26, 'With solutions', null::int, 'The trick is simple once you know it. Adding to my notes.'),
      ('3Sum', 27, 17, 'No', null::int, 'Sort first, then move the pointer that can only improve the answer.'),
      ('Longest Substring Without Repeating Characters', 27, 28, 'With hints', null::int, 'Got it after sketching the first three steps on paper.'),
      ('Best Time to Buy and Sell Stock', 21, 6, 'With hints', null::int, null::text),
      ('Valid Parentheses', 21, 8, 'Yes', null::int, null::text),
      ('Binary Search', 19, 18, 'Yes', null::int, 'Straightforward once I drew the example on paper first.'),
      ('Min Stack', 19, 35, 'No', null::int, 'Monotonic stack: pop while the new element beats the top.'),
      ('Longest Substring Without Repeating Characters', 17, 13, 'Yes', null::int, 'Knew the pattern as soon as I read the constraints.'),
      ('Search a 2D Matrix', 17, 33, 'Yes', null::int, 'Naming the variables well made the loop obvious.'),
      ('Min Stack', 11, 21, 'With hints', null::int, 'Cleaner solution than my first one. Variable names finally make sense.'),
      ('Reverse Linked List', 11, 13, 'Yes', null::int, null::text),
      ('Invert Binary Tree', 3, 22, 'With solutions', null::int, null::text),
      ('Merge two sorted event logs', 3, 18, 'Yes', null::int, null::text),
      ('Two Sum II - Input Array Is Sorted', 3, 13, 'Yes', null::int, null::text),
      ('Maximum Depth of Binary Tree', 1, 7, 'Yes', null::int, null::text),
      ('Min Stack', 0, 22, 'Yes', null::int, null::text),
      ('Number of Islands', 0, 21, 'Yes', null::int, null::text)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
end
$persona$;
-- END GENERATED frank@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED peter@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000003';
begin
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', false, 117),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', true, 117),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', false, 113),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 111),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', false, 111),
      ('Product of Array Except Self', 238, 'https://leetcode.com/problems/product-of-array-except-self/', 'Medium', 'Arrays & Hashing', false, 105),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', false, 99),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', false, 97),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', false, 97),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', false, 96),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', true, 88),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 88),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', false, 87),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', false, 81),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', false, 79),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', false, 79),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', false, 78),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', false, 71),
      ('Merge Two Sorted Lists', 21, 'https://leetcode.com/problems/merge-two-sorted-lists/', 'Easy', 'Linked List', false, 45),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', false, 45),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', false, 41),
      ('LRU cache for API responses', null::int, null::text, 'Medium', 'Linked List', false, 40),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', true, 34),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', false, 34),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', false, 33),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', false, 32),
      ('Binary Tree Right Side View', 199, 'https://leetcode.com/problems/binary-tree-right-side-view/', 'Medium', 'Trees', false, 28),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', false, 28),
      ('K Closest Points to Origin', 973, 'https://leetcode.com/problems/k-closest-points-to-origin/', 'Medium', 'Heap / Prio Queue', false, 22),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', false, 21),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', false, 18),
      ('Rotting Oranges', 994, 'https://leetcode.com/problems/rotting-oranges/', 'Medium', 'Graphs', false, 18),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', false, 6),
      ('House Robber', 198, 'https://leetcode.com/problems/house-robber/', 'Medium', '1-D DP', false, 3),
      ('Coin Change', 322, 'https://leetcode.com/problems/coin-change/', 'Medium', '1-D DP', false, 2),
      ('Merge Intervals', 56, 'https://leetcode.com/problems/merge-intervals/', 'Medium', 'Intervals', false, 2),
      ('Maximum Subarray', 53, 'https://leetcode.com/problems/maximum-subarray/', 'Medium', 'Greedy', false, 1),
      ('Merge k Sorted Lists', 23, 'https://leetcode.com/problems/merge-k-sorted-lists/', 'Hard', 'Linked List', false, 0)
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
      ('Contains Duplicate', 117, 13, 'Yes', null::int, null::text),
      ('Valid Anagram', 117, 11, 'Yes', null::int, 'Counting first and deciding second keeps the logic simple.'),
      ('Two Sum', 113, 11, 'Yes', null::int, null::text),
      ('Group Anagrams', 111, 23, 'With hints', null::int, 'Key idea: a canonical key per group.'),
      ('Top K Frequent Elements', 111, 27, 'Yes', null::int, 'Finished with time to spare. Complexity: O(n) time, O(n) space.'),
      ('Product of Array Except Self', 105, 35, 'No', null::int, 'Gave up on this one. Will read the solution and come back.'),
      ('Valid Anagram', 105, 5, 'Yes', null::int, null::text),
      ('Valid Palindrome', 99, 20, 'With hints', null::int, null::text),
      ('3Sum', 97, 50, 'With solutions', null::int, 'Could not get past the brute force. Solution used a technique I hadn''t practised yet.'),
      ('Group Anagrams', 97, 22, 'Yes', null::int, null::text),
      ('Two Sum II - Input Array Is Sorted', 97, 32, 'Yes', null::int, 'Knew the pattern as soon as I read the constraints.'),
      ('Container With Most Water', 96, 26, 'Yes', null::int, 'Naming the variables well made the loop obvious.'),
      ('Best Time to Buy and Sell Stock', 88, 11, 'Yes', null::int, null::text),
      ('Longest Substring Without Repeating Characters', 88, 25, 'With solutions', null::int, 'The window is just two indices and a counter. I overbuilt it.'),
      ('Valid Palindrome', 87, 10, 'Yes', null::int, null::text),
      ('Valid Parentheses', 87, 10, 'With hints', null::int, 'Close to a good solution but missed a duplicate-handling case.'),
      ('Min Stack', 81, 21, 'Yes', null::int, null::text),
      ('Product of Array Except Self', 81, 35, 'With solutions', null::int, 'Wrote it from scratch. Fewer bugs than last time.'),
      ('Binary Search', 79, 8, 'Yes', null::int, 'Clean on the first pass. Wrote the brute force in my head, saw the cost, fixed it.'),
      ('Daily Temperatures', 79, 37, 'With hints', null::int, 'Messy first version. Cleaned it up after it passed.'),
      ('Search a 2D Matrix', 78, 53, 'With solutions', null::int, 'Off-by-one again. Use `lo < hi` and never `mid + 1` by reflex.'),
      ('3Sum', 71, 27, 'Yes', null::int, null::text),
      ('Daily Temperatures', 71, 15, 'Yes', null::int, null::text),
      ('Koko Eating Bananas', 71, 53, 'With solutions', null::int, 'I wouldn''t have found this in an interview. Redo in a few weeks.'),
      ('Longest Substring Without Repeating Characters', 71, 13, 'With hints', null::int, 'Recognised it as the same pattern straight away.'),
      ('Valid Parentheses', 71, 13, 'Yes', null::int, 'Same idea as one I did last week, so this one went quickly.'),
      ('Koko Eating Bananas', 45, 13, 'Yes', null::int, 'Edge cases (empty input, single element) caught before running.'),
      ('Longest Substring Without Repeating Characters', 45, 27, 'Yes', null::int, null::text),
      ('Merge Two Sorted Lists', 45, 25, 'With solutions', null::int, 'Read the editorial. The key insight was not obvious from the statement.'),
      ('Reverse Linked List', 45, 18, 'Yes', null::int, 'Straightforward once I drew the example on paper first.'),
      ('Linked List Cycle', 41, 16, 'Yes', null::int, null::text),
      ('LRU cache for API responses', 40, 31, 'Yes', null::int, null::text),
      ('Invert Binary Tree', 34, 17, 'Yes', null::int, null::text),
      ('Maximum Depth of Binary Tree', 34, 18, 'Yes', null::int, null::text),
      ('Binary Tree Level Order Traversal', 33, 37, 'Yes', null::int, 'Tested two small cases by hand before submitting. Passed first try.'),
      ('LRU cache for API responses', 32, 27, 'Yes', null::int, null::text),
      ('Validate Binary Search Tree', 32, 21, 'Yes', null::int, null::text),
      ('Binary Tree Right Side View', 28, 20, 'Yes', null::int, 'Recursion: trust the helper to handle the children.'),
      ('Kth Largest Element in an Array', 28, 19, 'With hints', null::int, 'Needed the hint to see what to keep in the map.'),
      ('K Closest Points to Origin', 22, 42, 'No', null::int, 'Needs a technique I haven''t learned yet.'),
      ('Subsets', 21, 30, 'Yes', null::int, null::text),
      ('Linked List Cycle', 18, 13, 'Yes', null::int, null::text),
      ('Number of Islands', 18, 43, 'With solutions', null::int, 'Solution was shorter than my attempt by half. Need to trust the recurrence.'),
      ('Rotting Oranges', 18, 48, 'No', null::int, 'Time limit exceeded on large inputs: my solution was quadratic.'),
      ('Course Schedule', 6, 27, 'No', null::int, 'Topological order: track in-degrees, process zeros.'),
      ('Maximum Depth of Binary Tree', 6, 8, 'Yes', null::int, null::text),
      ('House Robber', 3, 27, 'No', null::int, 'State: best up to i. Write the recurrence in words before code.'),
      ('Rotting Oranges', 3, 37, 'With solutions', null::int, 'Too many moving parts for me right now. Writing the invariant down helped.'),
      ('Coin Change', 2, 44, 'With hints', null::int, 'Got it after sketching the first three steps on paper.'),
      ('Merge Intervals', 2, 46, 'No', null::int, 'Sort by start, then sweep and merge while they overlap.'),
      ('K Closest Points to Origin', 1, 18, 'With solutions', null::int, 'Solved it without peeking at my notes this time.'),
      ('Maximum Subarray', 1, 29, 'No', null::int, null::text),
      ('Course Schedule', 0, 26, 'With solutions', 2, 'Better, still shaky on the edge cases.'),
      ('Kth Largest Element in an Array', 0, 13, 'Yes', null::int, null::text),
      ('Merge k Sorted Lists', 0, 46, 'No', null::int, 'Draw the pointers before and after each step.'),
      ('Number of Islands', 0, 18, 'With hints', null::int, null::text)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
end
$persona$;
-- END GENERATED peter@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED lulu@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000004';
begin
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', true, 169),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', false, 169),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', false, 168),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 165),
      ('Longest Consecutive Sequence', 128, 'https://leetcode.com/problems/longest-consecutive-sequence/', 'Medium', 'Arrays & Hashing', false, 160),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', false, 160),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', false, 157),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', false, 152),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', false, 150),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', false, 150),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', false, 142),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 141),
      ('Longest Repeating Character Replacement', 424, 'https://leetcode.com/problems/longest-repeating-character-replacement/', 'Medium', 'Sliding Window', false, 140),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', false, 140),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', false, 137),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', false, 135),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', false, 133),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', false, 133),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', false, 126),
      ('Find Minimum in Rotated Sorted Array', 153, 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/', 'Medium', 'Binary Search', false, 123),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', false, 99),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', false, 94),
      ('Reorder List', 143, 'https://leetcode.com/problems/reorder-list/', 'Medium', 'Linked List', false, 91),
      ('Remove Nth Node From End of List', 19, 'https://leetcode.com/problems/remove-nth-node-from-end-of-list/', 'Medium', 'Linked List', false, 89),
      ('LRU Cache', 146, 'https://leetcode.com/problems/lru-cache/', 'Medium', 'Linked List', false, 88),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', false, 84),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', false, 78),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', false, 75),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', false, 73),
      ('Count Good Nodes in Binary Tree', 1448, 'https://leetcode.com/problems/count-good-nodes-in-binary-tree/', 'Medium', 'Trees', false, 70),
      ('Kth Smallest Element in a BST', 230, 'https://leetcode.com/problems/kth-smallest-element-in-a-bst/', 'Medium', 'Trees', false, 67),
      ('Retry queue with exponential backoff', null::int, null::text, 'Medium', 'Heap / Prio Queue', false, 65),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', false, 35),
      ('K Closest Points to Origin', 973, 'https://leetcode.com/problems/k-closest-points-to-origin/', 'Medium', 'Heap / Prio Queue', false, 34),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', false, 31),
      ('Combination Sum', 39, 'https://leetcode.com/problems/combination-sum/', 'Medium', 'Backtracking', false, 30),
      ('Permutations', 46, 'https://leetcode.com/problems/permutations/', 'Medium', 'Backtracking', false, 29),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', false, 28),
      ('Max Area of Island', 695, 'https://leetcode.com/problems/max-area-of-island/', 'Medium', 'Graphs', false, 26),
      ('Rotting Oranges', 994, 'https://leetcode.com/problems/rotting-oranges/', 'Medium', 'Graphs', false, 23),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', false, 21),
      ('Climbing Stairs', 70, 'https://leetcode.com/problems/climbing-stairs/', 'Easy', '1-D DP', true, 19),
      ('House Robber', 198, 'https://leetcode.com/problems/house-robber/', 'Medium', '1-D DP', false, 16),
      ('Coin Change', 322, 'https://leetcode.com/problems/coin-change/', 'Medium', '1-D DP', false, 9),
      ('Longest Increasing Subsequence', 300, 'https://leetcode.com/problems/longest-increasing-subsequence/', 'Medium', '1-D DP', false, 4),
      ('Merge Intervals', 56, 'https://leetcode.com/problems/merge-intervals/', 'Medium', 'Intervals', false, 2),
      ('Binary Tree Maximum Path Sum', 124, 'https://leetcode.com/problems/binary-tree-maximum-path-sum/', 'Hard', 'Trees', false, 1)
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
      ('Contains Duplicate', 169, 14, 'Yes', null::int, null::text),
      ('Valid Anagram', 169, 11, 'With hints', null::int, 'Should have asked the clarifying question about sorted input earlier.'),
      ('Two Sum', 168, 20, 'With hints', null::int, 'Stuck for ten minutes, then a hint about the data structure unlocked it.'),
      ('Group Anagrams', 165, 36, 'Yes', null::int, null::text),
      ('Longest Consecutive Sequence', 160, 53, 'With solutions', null::int, 'Understood the solution only after re-implementing it from memory.'),
      ('Top K Frequent Elements', 160, 19, 'Yes', null::int, 'Straightforward once I drew the example on paper first.'),
      ('Valid Palindrome', 157, 7, 'Yes', null::int, null::text),
      ('Top K Frequent Elements', 152, 13, 'Yes', null::int, 'Wrote it from scratch. Fewer bugs than last time.'),
      ('Two Sum II - Input Array Is Sorted', 152, 47, 'No', null::int, 'Gave up on this one. Will read the solution and come back.'),
      ('3Sum', 150, 23, 'With hints', null::int, null::text),
      ('Container With Most Water', 150, 41, 'With hints', null::int, 'Two pointers needs a proof of which side to move; I guessed at first.'),
      ('3Sum', 142, 22, 'Yes', null::int, 'Same idea as one I did last week, so this one went quickly.'),
      ('Best Time to Buy and Sell Stock', 142, 12, 'Yes', null::int, null::text),
      ('Longest Substring Without Repeating Characters', 141, 23, 'Yes', null::int, null::text),
      ('Longest Repeating Character Replacement', 140, 36, 'No', null::int, 'The window is just two indices and a counter. I overbuilt it.'),
      ('Two Sum', 140, 6, 'Yes', null::int, 'Finished with time to spare. Complexity: O(n) time, O(n) space.'),
      ('Valid Parentheses', 140, 16, 'With hints', null::int, 'Push indices, not values, when the answer needs distance.'),
      ('Min Stack', 137, 34, 'No', null::int, 'Write down what the stack means at every step.'),
      ('Daily Temperatures', 135, 50, 'With solutions', null::int, 'Read the editorial. The key insight was not obvious from the statement.'),
      ('Binary Search', 133, 11, 'Yes', null::int, null::text),
      ('Container With Most Water', 133, 22, 'Yes', null::int, 'Better, still shaky on the edge cases.'),
      ('Search a 2D Matrix', 133, 16, 'Yes', null::int, null::text),
      ('Daily Temperatures', 126, 20, 'Yes', null::int, null::text),
      ('Koko Eating Bananas', 126, 31, 'With solutions', null::int, 'Watched a walkthrough, then wrote it myself the next day.'),
      ('Find Minimum in Rotated Sorted Array', 123, 43, 'With hints', null::int, 'Binary search on the answer: write the feasibility check first.'),
      ('Longest Repeating Character Replacement', 123, 27, 'With solutions', null::int, 'Second time, much smoother. Remembered the key insight.'),
      ('Two Sum II - Input Array Is Sorted', 123, 32, 'With solutions', null::int, 'I remembered the idea but not the details; reconstructing it was good practice.'),
      ('Valid Parentheses', 123, 12, 'Yes', null::int, null::text),
      ('Find Minimum in Rotated Sorted Array', 99, 12, 'Yes', null::int, null::text),
      ('Koko Eating Bananas', 99, 21, 'With hints', null::int, 'Solved it without peeking at my notes this time.'),
      ('Reverse Linked List', 99, 13, 'Yes', null::int, null::text),
      ('Linked List Cycle', 94, 12, 'Yes', null::int, 'Edge cases (empty input, single element) caught before running.'),
      ('Two Sum II - Input Array Is Sorted', 94, 19, 'With hints', null::int, 'Recognised it as the same pattern straight away.'),
      ('Reorder List', 91, 34, 'Yes', null::int, null::text),
      ('Remove Nth Node From End of List', 89, 44, 'With hints', null::int, 'Draw the pointers before and after each step.'),
      ('LRU Cache', 88, 32, 'With solutions', null::int, 'Dummy head node removes the special case.'),
      ('Invert Binary Tree', 84, 10, 'Yes', null::int, 'Easy to over-think. The simple version was right.'),
      ('Maximum Depth of Binary Tree', 78, 10, 'Yes', null::int, null::text),
      ('Binary Tree Level Order Traversal', 75, 43, 'With hints', null::int, 'Messy first version. Cleaned it up after it passed.'),
      ('Koko Eating Bananas', 73, 12, 'Yes', null::int, 'Cleaner solution than my first one. Variable names finally make sense.'),
      ('Validate Binary Search Tree', 73, 52, 'With solutions', null::int, 'Too many moving parts for me right now. Writing the invariant down helped.'),
      ('Count Good Nodes in Binary Tree', 70, 38, 'With hints', null::int, null::text),
      ('Remove Nth Node From End of List', 70, 22, 'Yes', null::int, null::text),
      ('Kth Smallest Element in a BST', 67, 19, 'Yes', null::int, null::text),
      ('LRU Cache', 65, 29, 'With hints', null::int, null::text),
      ('Retry queue with exponential backoff', 65, 23, 'Yes', null::int, 'A min-heap of size k keeps the k largest; the root is the answer.'),
      ('Validate Binary Search Tree', 65, 18, 'Yes', null::int, null::text),
      ('Binary Tree Level Order Traversal', 35, 17, 'Yes', null::int, 'Naming the variables well made the loop obvious.'),
      ('Count Good Nodes in Binary Tree', 35, 21, 'Yes', null::int, null::text),
      ('Kth Largest Element in an Array', 35, 20, 'With hints', null::int, 'Heap push/pop is O(log n); sorting everything was overkill.'),
      ('K Closest Points to Origin', 34, 30, 'With hints', null::int, 'Needed the hint to see what to keep in the map.'),
      ('LRU Cache', 34, 13, 'Yes', null::int, 'Clean on the first pass. Wrote the brute force in my head, saw the cost, fixed it.'),
      ('Subsets', 31, 35, 'With hints', null::int, 'Choose, explore, un-choose. Forgetting to undo the choice breaks everything.'),
      ('Combination Sum', 30, 44, 'No', null::int, 'Confused the problem with a similar one and went down the wrong path.'),
      ('Permutations', 29, 29, 'Yes', null::int, null::text),
      ('Number of Islands', 28, 43, 'With hints', null::int, 'Brute force was easy; getting from O(n^2) to O(n) needed a nudge.'),
      ('Max Area of Island', 26, 34, 'With hints', null::int, 'Peeked at the first line of the hint, then it clicked.'),
      ('Kth Largest Element in an Array', 23, 25, 'Yes', null::int, null::text),
      ('Rotting Oranges', 23, 32, 'Yes', null::int, null::text),
      ('Course Schedule', 21, 49, 'With solutions', null::int, 'Mark visited when you enqueue, not when you pop.'),
      ('Climbing Stairs', 19, 12, 'Yes', null::int, null::text),
      ('Combination Sum', 16, 19, 'With solutions', null::int, 'I wouldn''t have found this in an interview. Redo in a few weeks.'),
      ('House Robber', 16, 26, 'Yes', null::int, null::text),
      ('Coin Change', 9, 27, 'Yes', null::int, null::text),
      ('Course Schedule', 9, 13, 'With hints', null::int, null::text),
      ('Number of Islands', 9, 21, 'Yes', -3, 'Faster than last time, but I forgot the base case first.'),
      ('Longest Increasing Subsequence', 4, 27, 'With solutions', 5, 'Bottom-up with two variables beats a table here.'),
      ('Merge Intervals', 2, 20, 'With hints', null::int, 'Close to a good solution but missed a duplicate-handling case.'),
      ('Binary Tree Maximum Path Sum', 1, 50, 'No', null::int, 'Got lost in the edge cases. Need a cleaner way to think about this.'),
      ('Combination Sum', 0, 24, 'With hints', null::int, null::text)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
end
$persona$;
-- END GENERATED lulu@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED larry@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000005';
begin
  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, solved_before, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id, v.before,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', false, 230),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', false, 230),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', true, 227),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', false, 223),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', false, 220),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', false, 216),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', false, 215),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', false, 213),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', false, 210),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', false, 207),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', false, 192),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', true, 183),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', false, 179),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', false, 178),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', false, 170),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', false, 148),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', false, 148),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', false, 146),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', false, 136),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', false, 125),
      ('Merge Two Sorted Lists', 21, 'https://leetcode.com/problems/merge-two-sorted-lists/', 'Easy', 'Linked List', false, 125),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', false, 118),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', false, 108),
      ('Binary Tree Right Side View', 199, 'https://leetcode.com/problems/binary-tree-right-side-view/', 'Medium', 'Trees', false, 107),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', false, 107),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', false, 103),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', false, 95),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', false, 91),
      ('Parse nested JSON paths', null::int, null::text, 'Medium', 'Recursion', false, 91),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', false, 83),
      ('Minimum Window Substring', 76, 'https://leetcode.com/problems/minimum-window-substring/', 'Hard', 'Sliding Window', false, 81)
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
      ('Contains Duplicate', 230, 17, 'Yes', null::int, null::text),
      ('Valid Anagram', 230, 18, 'With hints', null::int, 'Key idea: a canonical key per group.'),
      ('Two Sum', 227, 8, 'Yes', null::int, 'Naming the variables well made the loop obvious.'),
      ('Group Anagrams', 223, 29, 'Yes', null::int, null::text),
      ('Top K Frequent Elements', 220, 19, 'Yes', null::int, null::text),
      ('Valid Palindrome', 216, 17, 'Yes', null::int, 'Sort first, then move the pointer that can only improve the answer.'),
      ('Two Sum II - Input Array Is Sorted', 215, 24, 'Yes', null::int, null::text),
      ('3Sum', 213, 30, 'Yes', null::int, null::text),
      ('Container With Most Water', 210, 45, 'With solutions', null::int, 'Too many moving parts for me right now. Writing the invariant down helped.'),
      ('Valid Anagram', 210, 5, 'Yes', null::int, 'Wrote it from scratch. Fewer bugs than last time.'),
      ('Best Time to Buy and Sell Stock', 207, 13, 'Yes', null::int, null::text),
      ('Top K Frequent Elements', 207, 20, 'Yes', null::int, null::text),
      ('Two Sum', 207, 11, 'Yes', null::int, null::text),
      ('3Sum', 192, 20, 'Yes', null::int, 'Same idea as one I did last week, so this one went quickly.'),
      ('Longest Substring Without Repeating Characters', 192, 27, 'With solutions', null::int, 'Understood the solution only after re-implementing it from memory.'),
      ('Longest Substring Without Repeating Characters', 183, 18, 'With hints', null::int, null::text),
      ('Valid Parentheses', 183, 7, 'Yes', null::int, null::text),
      ('Min Stack', 179, 23, 'Yes', null::int, 'Push indices, not values, when the answer needs distance.'),
      ('Container With Most Water', 178, 16, 'With hints', null::int, 'Brute force was easy; getting from O(n^2) to O(n) needed a nudge.'),
      ('Daily Temperatures', 178, 22, 'Yes', null::int, null::text),
      ('Binary Search', 170, 17, 'Yes', null::int, null::text),
      ('Container With Most Water', 148, 27, 'Yes', null::int, null::text),
      ('Koko Eating Bananas', 148, 21, 'No', null::int, null::text),
      ('Search a 2D Matrix', 148, 46, 'With hints', null::int, null::text),
      ('Reverse Linked List', 146, 14, 'Yes', null::int, null::text),
      ('Linked List Cycle', 136, 11, 'Yes', null::int, null::text),
      ('Invert Binary Tree', 125, 17, 'With hints', null::int, 'Recursion: trust the helper to handle the children.'),
      ('Koko Eating Bananas', 125, 25, 'With solutions', null::int, 'Solution was shorter than my attempt by half. Need to trust the recurrence.'),
      ('Merge Two Sorted Lists', 125, 13, 'Yes', null::int, null::text),
      ('Search a 2D Matrix', 125, 18, 'Yes', null::int, null::text),
      ('Invert Binary Tree', 118, 5, 'Yes', null::int, null::text),
      ('Linked List Cycle', 118, 12, 'Yes', null::int, 'Straightforward once I drew the example on paper first.'),
      ('Maximum Depth of Binary Tree', 118, 14, 'With hints', null::int, null::text),
      ('Binary Tree Level Order Traversal', 108, 42, 'With hints', null::int, 'I kept solving the wrong subproblem. Re-reading the question helped.'),
      ('Binary Tree Right Side View', 107, 46, 'With solutions', null::int, 'I wouldn''t have found this in an interview. Redo in a few weeks.'),
      ('Validate Binary Search Tree', 107, 36, 'With hints', null::int, 'Stuck for ten minutes, then a hint about the data structure unlocked it.'),
      ('Kth Largest Element in an Array', 103, 34, 'With hints', null::int, 'Heap push/pop is O(log n); sorting everything was overkill.'),
      ('Koko Eating Bananas', 95, 31, 'With hints', null::int, null::text),
      ('Maximum Depth of Binary Tree', 95, 11, 'Yes', null::int, null::text),
      ('Subsets', 95, 46, 'No', null::int, 'Not enough time to finish; got the first half right.'),
      ('Validate Binary Search Tree', 95, 14, 'Yes', -40, 'Tested two small cases by hand before submitting. Passed first try.'),
      ('Number of Islands', 91, 33, 'Yes', null::int, 'Build the adjacency list first, then it is a standard traversal.'),
      ('Parse nested JSON paths', 91, 38, 'With hints', null::int, null::text),
      ('Binary Tree Level Order Traversal', 83, 18, 'Yes', null::int, null::text),
      ('Course Schedule', 83, 32, 'With solutions', null::int, 'Topological order: track in-degrees, process zeros.'),
      ('Binary Tree Right Side View', 81, 28, 'With hints', null::int, 'Should have asked the clarifying question about sorted input earlier.'),
      ('Minimum Window Substring', 81, 49, 'No', null::int, 'Wrong approach for 30 minutes. Should have tried small examples sooner.'),
      ('Parse nested JSON paths', 81, 20, 'Yes', null::int, null::text),
      ('Subsets', 81, 22, 'With solutions', null::int, 'Faster than last time, but I forgot the base case first.')
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;
end
$persona$;
-- END GENERATED larry@leetlog.test (pnpm seed:generate; do not edit by hand)
