-- Local development only. Runs on `supabase db reset` against the local stack
-- (config.toml [db.seed]); `supabase db push` to the hosted project applies
-- migrations only and never runs this file.
--
-- Test personas for the "Dev sign-in" form (NEXT_PUBLIC_DEV_LOGIN=true), one per
-- Plan state. They share the password `leetlog-dev-password`, have no Stripe ids.
--
--   email                Plan             Problems  Display Name
--   fiona@leetlog.test   Free              9        (none: fiona)
--   frank@leetlog.test   Free             20        (none: frank)  at the Problem limit
--   peter@leetlog.test   Pro              38        Peter          the landing showcase's user
--   lulu@leetlog.test    Lifetime         47        Lulu Lifetime
--   larry@leetlog.test   Free (was Pro)   31        Larry Lapsed   Lapsed: over the limit
--   emil@leetlog.test    Free              0        (none: emil)   empty dashboard
--   newton@leetlog.test  Free              1        Newton New     brand-new account
--
-- Some personas have a full Display Name seeded, the others none, so the
-- default (the email's local part) is on the form too.
--
-- The Problems, Attempts, extra Templates, Patterns and links of the seasoned
-- personas come from a seeded, deterministic generator (scripts/lib/seed; run
-- `pnpm seed:generate` after changing it, never edit the GENERATED blocks below).
-- Real LeetCode problems plus a few of the persona's own, believable times,
-- outcomes and reflections, dates as days before today. A unit test fails if
-- this file drifts from the generator.
--
-- Every new user gets one default Template and one default Pattern ("Hash Map")
-- from the sign-up trigger, and no Problem. Newton New is exactly a new account.
--
-- Emil Empty and Newton New show the empty tracker and dashboard (with the First-run
-- hint). For the fully empty Templates and Patterns pages, sign in as Emil and delete
-- the two defaults (they do not come back).
--
-- RE-RUNNABLE, SCOPED TO THE PERSONAS. Every persona is first deleted by its fixed
-- id (auth.users cascades to everything it owns) and then created again, so
--     psql -1 -v ON_ERROR_STOP=1 -f supabase/seed.sql
-- refreshes the personas on a running database and touches no other user: not a
-- real account, not the demo. (The id list is the only thing the deletes look at.)
-- One persona only, the others untouched (e.g. after changing just its profile):
--     psql -1 -v ON_ERROR_STOP=1 -c "set leetlog.only_persona = 'peter@leetlog.test'" -f supabase/seed.sql
--
-- !! NEVER RUN THIS AGAINST A HOSTED OR PRODUCTION DATABASE !! It creates users with a
-- known password. The guard below refuses unless the database is the local stack, which
-- is the only one that uses the well-known default JWT secret. It cannot be skipped by a flag.
--
-- Keep src/lib/dev-personas.ts in sync with this list (a test checks it).
-- Topics and the (Free) profile row are created per user by the
-- on_auth_user_created trigger.

do $guard$
begin
  if coalesce(current_setting('app.settings.jwt_secret', true), '')
     is distinct from 'super-secret-jwt-token-with-at-least-32-characters-long' then
    raise exception 'supabase/seed.sql creates users with a known password: local stack only. Aborting.';
  end if;
end
$guard$;

do $seed$
declare
  persona record;
  uid uuid;
  only_persona text := coalesce(current_setting('leetlog.only_persona', true), '');
  seeded int := 0;
begin
  for persona in
    select * from (values
      ('d0000000-0000-4000-8000-000000000001'::uuid, 'fiona@leetlog.test',  'Fiona Free',    'free',     null::text),
      ('d0000000-0000-4000-8000-000000000002'::uuid, 'frank@leetlog.test',  'Frank Full',    'free',     null),
      ('d0000000-0000-4000-8000-000000000003'::uuid, 'peter@leetlog.test',  'Peter Pro',     'pro',      'Peter'),
      ('d0000000-0000-4000-8000-000000000004'::uuid, 'lulu@leetlog.test',   'Lulu Lifetime', 'lifetime', 'Lulu Lifetime'),
      ('d0000000-0000-4000-8000-000000000005'::uuid, 'larry@leetlog.test',  'Larry Lapsed',  'free',     'Larry Lapsed'),
      ('d0000000-0000-4000-8000-000000000006'::uuid, 'emil@leetlog.test',   'Emil Empty',    'free',     null),
      ('d0000000-0000-4000-8000-000000000007'::uuid, 'newton@leetlog.test', 'Newton New',    'free',     'Newton New')
    ) as p (id, email, name, plan, display_name)
    where only_persona in ('', p.email)
  loop
    uid := persona.id;
    seeded := seeded + 1;

    -- Replace the persona, nothing else: by fixed id, cascading to its own rows.
    delete from auth.users where id = uid;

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

    update public.profiles set plan = persona.plan where user_id = uid;
    -- A seeded Display Name; none keeps the default derived from the email.
    if persona.display_name is not null then
      update public.profiles set username = persona.display_name where user_id = uid;
    end if;
  end loop;
  -- A mistyped email would otherwise re-seed nobody without a word.
  if seeded = 0 then
    raise exception 'leetlog.only_persona: % is not a persona', only_persona;
  end if;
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
  if coalesce(current_setting('leetlog.only_persona', true), '') not in ('', 'fiona@leetlog.test') then
    return;
  end if;

  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', 19),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', 19),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', 13),
      ('Check if two CSV columns hold the same values', null::int, null::text, 'Easy', 'Arrays & Hashing', 7),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', 6),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', 6),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', 3),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', 2),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', 0)
  ) as v (name, num, url, diff, topic, created)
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

  -- Submissions (generated): problem, days ago, seconds after midnight, seconds until the day's last submit,
  -- LeetCode id, verdict, language, code, runtime ms, memory KB, "beats %" for both, tests passed/total,
  -- failing input, output, expected, error. Never in the future: a day whose last submit is not yet
  -- two minutes past moves back as a whole, order and gaps kept.
  insert into public.submissions
    (user_id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb,
     runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output,
     expected_output, error_message, created_at)
  select uid, a.id, t.at, 'leetcode',
         v.ext, v.status, v.lang, v.code, v.runtime, v.memory, v.runtime_pct, v.memory_pct,
         v.passed, v.total, v.input, v.output, v.expected, v.error, t.at
  from (values
      ('Best Time to Buy and Sell Stock', 6, 74016, 0, '1844814182', 'accepted', 'python3', E'class Solution:\n    def maxProfit(self, prices: List[int]) -> int:\n        lowest = prices[0]\n        best = 0\n        for price in prices:\n            lowest = min(lowest, price)\n            best = max(best, price - lowest)\n        return best', 46, 26642, 31.58, 72.02, 212, 212, null::text, null::text, null::text, null::text),
      ('Valid Parentheses', 3, 69930, 412, '1847769233', 'wrong_answer', 'python3', E'class Solution:\n    def isValid(self, s: str) -> bool:\n        pairs = {")": "(", "]": "[", "}": "{"}\n        stack = []\n        for ch in s:\n            if ch in pairs:\n                if not stack or stack.pop() != pairs[ch]:\n                    return False\n            else:\n                stack.append(ch)\n        return True', null::int, null::int, null::numeric, null::numeric, 76, 99, E'"["', E'true', E'false', null::text),
      ('Valid Parentheses', 3, 70342, 0, '1847773762', 'accepted', 'python3', E'class Solution:\n    def isValid(self, s: str) -> bool:\n        pairs = {")": "(", "]": "[", "}": "{"}\n        stack = []\n        for ch in s:\n            if ch in pairs:\n                if not stack or stack.pop() != pairs[ch]:\n                    return False\n            else:\n                stack.append(ch)\n        return not stack', 0, 17976, 100.00, 21.92, 99, 99, null::text, null::text, null::text, null::text),
      ('Group Anagrams', 2, 55267, 0, '1848607945', 'accepted', 'python3', E'class Solution:\n    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:\n        groups = defaultdict(list)\n        for word in strs:\n            count = [0] * 26\n            for ch in word:\n                count[ord(ch) - ord("a")] += 1\n            groups[tuple(count)].append(word)\n        return list(groups.values())', 8, 20394, 85.15, 71.58, 126, 126, null::text, null::text, null::text, null::text),
      ('Best Time to Buy and Sell Stock', 0, 65556, 3568, '1850721124', 'wrong_answer', 'python3', E'class Solution:\n    def maxProfit(self, prices: List[int]) -> int:\n        return max(prices) - min(prices)', null::int, null::int, null::numeric, null::numeric, 0, 212, E'[7,1,5,3,6,4]', E'6', E'5', null::text),
      ('Best Time to Buy and Sell Stock', 0, 65680, 3444, '1850722484', 'accepted', 'python3', E'class Solution:\n    def maxProfit(self, prices: List[int]) -> int:\n        lowest = prices[0]\n        best = 0\n        for price in prices:\n            lowest = min(lowest, price)\n            best = max(best, price - lowest)\n        return best', 23, 26443, 84.30, 85.59, 212, 212, null::text, null::text, null::text, null::text),
      ('Longest Substring Without Repeating Characters', 0, 67331, 1793, '1850740644', 'wrong_answer', 'python3', E'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        last = {}\n        left = best = 0\n        for right, ch in enumerate(s):\n            if ch in last:\n                left = last[ch] + 1\n            last[ch] = right\n            best = max(best, right - left + 1)\n        return best', null::int, null::int, null::numeric, null::numeric, 407, 988, E'"abba"', E'3', E'2', null::text),
      ('Longest Substring Without Repeating Characters', 0, 68045, 1079, '1850748499', 'accepted', 'python3', E'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        last = {}\n        left = best = 0\n        for right, ch in enumerate(s):\n            if ch in last and last[ch] >= left:\n                left = last[ch] + 1\n            last[ch] = right\n            best = max(best, right - left + 1)\n        return best', 12, 17969, 77.26, 43.02, 988, 988, null::text, null::text, null::text, null::text),
      ('Two Sum', 0, 68916, 208, '1850758080', 'accepted', 'python3', E'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        seen = {}\n        for i, x in enumerate(nums):\n            if target - x in seen:\n                return [seen[target - x], i]\n            seen[x] = i', 4, 18864, 20.66, 24.51, 63, 63, null::text, null::text, null::text, null::text),
      ('Two Sum', 0, 69124, 0, '1850760366', 'accepted', 'python3', E'class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        seen = {}\n        for i, x in enumerate(nums):\n            if target - x in seen:\n                return [seen[target - x], i]\n            seen[x] = i', 1, 18741, 81.19, 38.43, 63, 63, null::text, null::text, null::text, null::text)
  ) as v (name, ago, at, lead, ext, status, lang, code, runtime, memory, runtime_pct, memory_pct,
          passed, total, input, output, expected, error)
  cross join lateral (
    select least((current_date - v.ago)::timestamptz + make_interval(secs => v.at),
               now() - make_interval(secs => v.lead + 120)) as at
  ) t
  join public.problems p on p.user_id = uid and p.name = v.name
  join public.attempts a
    on a.user_id = uid and a.problem_id = p.id and a.attempted_on = current_date - v.ago;

  -- Templates (generated)
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
      ('Two Pointers (opposite ends)', 'Two Pointers', E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction', E'- Array or string, two indices', 'O(n) after an optional O(n log n) sort.', 'O(1) extra.', E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)', E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, 0
  from (values
      ('Two Pointers (opposite ends)', '3Sum', E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out')
  ) as v (template, title, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns (generated)
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window', 'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.', 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.', 'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).', 'Updating in the wrong place gives answers that are off by one element and pass the samples.');

  -- Links (generated): resolved by name; the trigger normalises the order of each pair
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
      ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
      ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Longest Substring Without Repeating Characters'),
      ('problem', 'Two Sum', 'template', 'Hash Map'),
      ('problem', 'Group Anagrams', 'template', 'Hash Map'),
      ('problem', 'Contains Duplicate', 'template', 'Hash Map'),
      ('problem', 'Valid Anagram', 'template', 'Hash Map')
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
end
$persona$;
-- END GENERATED fiona@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED frank@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000002';
begin
  if coalesce(current_setting('leetlog.only_persona', true), '') not in ('', 'frank@leetlog.test') then
    return;
  end if;

  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', 65),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', 65),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', 59),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', 48),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', 46),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', 46),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', 43),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', 36),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', 31),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', 31),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', 27),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', 21),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', 19),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', 19),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', 17),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', 11),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', 3),
      ('Merge two sorted event logs', null::int, null::text, 'Easy', 'Two Pointers', 3),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', 1),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', 0)
  ) as v (name, num, url, diff, topic, created)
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

  -- Submissions (generated): problem, days ago, seconds after midnight, seconds until the day's last submit,
  -- LeetCode id, verdict, language, code, runtime ms, memory KB, "beats %" for both, tests passed/total,
  -- failing input, output, expected, error. Never in the future: a day whose last submit is not yet
  -- two minutes past moves back as a whole, order and gaps kept.
  insert into public.submissions
    (user_id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb,
     runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output,
     expected_output, error_message, created_at)
  select uid, a.id, t.at, 'leetcode',
         v.ext, v.status, v.lang, v.code, v.runtime, v.memory, v.runtime_pct, v.memory_pct,
         v.passed, v.total, v.input, v.output, v.expected, v.error, t.at
  from (values
      ('Longest Substring Without Repeating Characters', 17, 51329, 2840, '1833564626', 'accepted', 'python3', E'class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        last = {}\n        left = best = 0\n        for right, ch in enumerate(s):\n            if ch in last and last[ch] >= left:\n                left = last[ch] + 1\n            last[ch] = right\n            best = max(best, right - left + 1)\n        return best', 17, 17840, 51.30, 67.39, 988, 988, null::text, null::text, null::text, null::text),
      ('Search a 2D Matrix', 17, 53549, 620, '1833589043', 'wrong_answer', 'python3', E'class Solution:\n    def searchMatrix(self, matrix: List[List[int]], target: int) -> bool:\n        rows, cols = len(matrix), len(matrix[0])\n        low, high = 0, rows * cols - 1\n        while low <= high:\n            mid = (low + high) // 2\n            value = matrix[mid // rows][mid % rows]\n            if value == target:\n                return True\n            if value < target:\n                low = mid + 1\n            else:\n                high = mid - 1\n        return False', null::int, null::int, null::numeric, null::numeric, 2, 133, E'[[1,3,5,7],[10,11,16,20],[23,30,34,60]]\n7', E'false', E'true', null::text),
      ('Search a 2D Matrix', 17, 54169, 0, '1833595863', 'accepted', 'python3', E'class Solution:\n    def searchMatrix(self, matrix: List[List[int]], target: int) -> bool:\n        rows, cols = len(matrix), len(matrix[0])\n        low, high = 0, rows * cols - 1\n        while low <= high:\n            mid = (low + high) // 2\n            value = matrix[mid // cols][mid % cols]\n            if value == target:\n                return True\n            if value < target:\n                low = mid + 1\n            else:\n                high = mid - 1\n        return False', 2, 18045, 58.98, 86.81, 133, 133, null::text, null::text, null::text, null::text),
      ('Min Stack', 11, 39343, 0, '1839432774', 'accepted', 'python3', E'class MinStack:\n\n    def __init__(self):\n        self.stack = []\n\n    def push(self, val: int) -> None:\n        low = min(val, self.stack[-1][1]) if self.stack else val\n        self.stack.append((val, low))\n\n    def pop(self) -> None:\n        self.stack.pop()\n\n    def top(self) -> int:\n        return self.stack[-1][0]\n\n    def getMin(self) -> int:\n        return self.stack[-1][1]', 52, 21149, 56.69, 62.35, 31, 31, null::text, null::text, null::text, null::text),
      ('Invert Binary Tree', 3, 62097, 1684, '1847683074', 'wrong_answer', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:\n        if root:\n            root.left = self.invertTree(root.right)\n            root.right = self.invertTree(root.left)\n        return root', null::int, null::int, null::numeric, null::numeric, 0, 77, E'[4,2,7,1,3,6,9]', E'[4,7,7,9,9,9,9]', E'[4,7,2,9,6,3,1]', null::text),
      ('Invert Binary Tree', 3, 62598, 1183, '1847688581', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:\n        if root:\n            root.left, root.right = self.invertTree(root.right), self.invertTree(root.left)\n        return root', 2, 17627, 61.58, 90.79, 77, 77, null::text, null::text, null::text, null::text),
      ('Two Sum II - Input Array Is Sorted', 3, 63781, 0, '1847701591', 'accepted', 'python3', E'class Solution:\n    def twoSum(self, numbers: List[int], target: int) -> List[int]:\n        left, right = 0, len(numbers) - 1\n        while left < right:\n            total = numbers[left] + numbers[right]\n            if total == target:\n                return [left + 1, right + 1]\n            if total < target:\n                left += 1\n            else:\n                right -= 1', 4, 18088, 19.98, 74.08, 24, 24, null::text, null::text, null::text, null::text),
      ('Maximum Depth of Binary Tree', 1, 56304, 0, '1849619349', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxDepth(self, root: Optional[TreeNode]) -> int:\n        if not root:\n            return 0\n        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))', 8, 18745, 19.46, 86.23, 39, 39, null::text, null::text, null::text, null::text),
      ('Min Stack', 0, 53540, 1805, '1850588949', 'accepted', 'python3', E'class MinStack:\n\n    def __init__(self):\n        self.stack = []\n\n    def push(self, val: int) -> None:\n        low = min(val, self.stack[-1][1]) if self.stack else val\n        self.stack.append((val, low))\n\n    def pop(self) -> None:\n        self.stack.pop()\n\n    def top(self) -> int:\n        return self.stack[-1][0]\n\n    def getMin(self) -> int:\n        return self.stack[-1][1]', 63, 21042, 25.78, 71.12, 31, 31, null::text, null::text, null::text, null::text),
      ('Number of Islands', 0, 55345, 0, '1850608801', 'accepted', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            grid[r][c] = "0"\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', 233, 19233, 48.96, 91.51, 49, 49, null::text, null::text, null::text, null::text)
  ) as v (name, ago, at, lead, ext, status, lang, code, runtime, memory, runtime_pct, memory_pct,
          passed, total, input, output, expected, error)
  cross join lateral (
    select least((current_date - v.ago)::timestamptz + make_interval(secs => v.at),
               now() - make_interval(secs => v.lead + 120)) as at
  ) t
  join public.problems p on p.user_id = uid and p.name = v.name
  join public.attempts a
    on a.user_id = uid and a.problem_id = p.id and a.attempted_on = current_date - v.ago;

  -- Templates (generated)
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
      ('Sliding Window (variable size)', 'Sliding Window', E'- "longest / shortest subarray or substring such that …"\n- A contiguous range with a constraint that can be checked incrementally\n- Array or string, all-positive numbers', E'- Two indices `left`, `right`\n- Hash map or counter for what is inside the window', 'O(n): each index moves right at most once.', 'O(k) for the window contents.', E'- Fixed size: shrink exactly when the window is longer than k\n- "At most K distinct": shrink while distinct > K\n- Minimum window: shrink while valid, record the best', E'- Update the answer **after** shrinking (longest) or **while valid** (shortest)\n- Negative numbers break the monotonic shrink logic'),
      ('Two Pointers (opposite ends)', 'Two Pointers', E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction', E'- Array or string, two indices', 'O(n) after an optional O(n log n) sort.', 'O(1) extra.', E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)', E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess'),
      ('Binary Search (on the answer)', 'Binary Search', E'- "Minimum X such that …" with a monotonic yes/no check\n- Sorted or rotated sorted input\n- n up to 10^9 or "minimise the maximum"', E'- Integers `lo`, `hi`; a feasibility function', 'O(log range × cost of the check).', 'O(1).', E'- Classic index search in a sorted array\n- Rotated array: compare mid with the right end\n- Search a 2D matrix as one flattened list', E'- Off-by-one in `lo`/`hi` updates: pick a loop invariant first\n- `mid = lo + (hi - lo) // 2` is safe in other languages')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, 0
  from (values
      ('Sliding Window (variable size)', 'Longest substring without repeating characters', E'def longest_unique(s):\n    seen, left, best = {}, 0, 0\n    for right, ch in enumerate(s):\n        if ch in seen and seen[ch] >= left:\n            left = seen[ch] + 1          # shrink past the repeat\n        seen[ch] = right\n        best = max(best, right - left + 1)\n    return best'),
      ('Two Pointers (opposite ends)', '3Sum', E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out'),
      ('Binary Search (on the answer)', 'Koko eating bananas', E'def min_speed(piles, hours):\n    lo, hi = 1, max(piles)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower\n            hi = mid\n        else:\n            lo = mid + 1\n    return lo')
  ) as v (template, title, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns (generated)
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Sorted input hints at two pointers or binary search', 'Choosing a technique', 'If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.', 'Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.', '3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.', 'Sorting destroys original indices (Two Sum asks for indices): use a hash map there.'),
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window', 'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.', 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.', 'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).', 'Updating in the wrong place gives answers that are off by one element and pass the samples.'),
    (uid, 'Matrix or graph traversal: mark visited when you push', 'Graphs', 'Mark a cell visited when it is added to the stack or queue, not when it is popped.', 'Otherwise the same cell is queued many times and BFS becomes exponential in the worst case.', 'Number of Islands: overwrite the cell with a sentinel as soon as it is discovered.', 'Mutating the input is fine in interviews if you say so; otherwise keep a `seen` set.');

  -- Links (generated): resolved by name; the trigger normalises the order of each pair
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
      ('template', 'Sliding Window (variable size)', 'topic', 'Sliding Window'),
      ('problem', 'Longest Substring Without Repeating Characters', 'template', 'Sliding Window (variable size)'),
      ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
      ('problem', '3Sum', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Container With Most Water', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Two Sum II - Input Array Is Sorted', 'template', 'Two Pointers (opposite ends)'),
      ('template', 'Binary Search (on the answer)', 'topic', 'Binary Search'),
      ('problem', 'Binary Search', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Search a 2D Matrix', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'topic', 'Two Pointers'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Two Pointers (opposite ends)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', '3Sum'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', 'Two Sum II - Input Array Is Sorted'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'template', 'Sliding Window (variable size)'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Longest Substring Without Repeating Characters'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'topic', 'Graphs'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'problem', 'Number of Islands'),
      ('problem', 'Two Sum', 'template', 'Hash Map'),
      ('problem', 'Group Anagrams', 'template', 'Hash Map'),
      ('problem', 'Contains Duplicate', 'template', 'Hash Map'),
      ('problem', 'Valid Anagram', 'template', 'Hash Map'),
      ('problem', 'Top K Frequent Elements', 'template', 'Hash Map')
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
end
$persona$;
-- END GENERATED frank@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED peter@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000003';
begin
  if coalesce(current_setting('leetlog.only_persona', true), '') not in ('', 'peter@leetlog.test') then
    return;
  end if;

  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', 150),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', 150),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', 144),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', 142),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', 131),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', 121),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', 115),
      ('Product of Array Except Self', 238, 'https://leetcode.com/problems/product-of-array-except-self/', 'Medium', 'Arrays & Hashing', 106),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', 96),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', 89),
      ('Trapping Rain Water', 42, 'https://leetcode.com/problems/trapping-rain-water/', 'Hard', 'Two Pointers', 87),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', 86),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', 82),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', 77),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', 75),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', 74),
      ('Largest Rectangle in Histogram', 84, 'https://leetcode.com/problems/largest-rectangle-in-histogram/', 'Hard', 'Stack', 72),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', 69),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', 65),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', 62),
      ('Sliding Window Maximum', 239, 'https://leetcode.com/problems/sliding-window-maximum/', 'Hard', 'Sliding Window', 60),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', 58),
      ('Merge Two Sorted Lists', 21, 'https://leetcode.com/problems/merge-two-sorted-lists/', 'Easy', 'Linked List', 54),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', 47),
      ('Merge k Sorted Lists', 23, 'https://leetcode.com/problems/merge-k-sorted-lists/', 'Hard', 'Linked List', 46),
      ('LRU cache for API responses', null::int, null::text, 'Medium', 'Linked List', 39),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', 38),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', 35),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', 28),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', 27),
      ('Binary Tree Maximum Path Sum', 124, 'https://leetcode.com/problems/binary-tree-maximum-path-sum/', 'Hard', 'Trees', 21),
      ('Binary Tree Right Side View', 199, 'https://leetcode.com/problems/binary-tree-right-side-view/', 'Medium', 'Trees', 19),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', 15),
      ('K Closest Points to Origin', 973, 'https://leetcode.com/problems/k-closest-points-to-origin/', 'Medium', 'Heap / Prio Queue', 7),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', 4),
      ('Find Median from Data Stream', 295, 'https://leetcode.com/problems/find-median-from-data-stream/', 'Hard', 'Heap / Prio Queue', 3),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', 2),
      ('Merge Intervals', 56, 'https://leetcode.com/problems/merge-intervals/', 'Medium', 'Intervals', 1)
  ) as v (name, num, url, diff, topic, created)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  -- Attempts (generated): problem, days ago, minutes, outcome, redo in N days, reflection
  insert into public.attempts
    (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on, reflection, created_at, updated_at)
  select uid, p.id, current_date - v.ago, v.minutes, v.solved::public.solve_status,
         current_date + v.redo, v.reflection,
         (current_date - v.ago)::timestamptz + interval '12 hours',
         (current_date - v.ago)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 150, 35, 'With hints', null::int, 'Needed the hint to see what to keep in the map.'),
      ('Valid Anagram', 150, 18, 'Yes', null::int, null::text),
      ('Two Sum', 144, 15, 'With hints', null::int, 'Key idea: a canonical key per group.'),
      ('Group Anagrams', 142, 67, 'With hints', null::int, 'Messy first version. Cleaned it up after it passed.'),
      ('Top K Frequent Elements', 131, 41, 'Yes', null::int, null::text),
      ('Contains Duplicate', 121, 13, 'Yes', null::int, null::text),
      ('Group Anagrams', 121, 30, 'Yes', null::int, null::text),
      ('Valid Palindrome', 121, 25, 'Yes', null::int, 'Sort first, then move the pointer that can only improve the answer.'),
      ('Two Sum II - Input Array Is Sorted', 115, 58, 'With hints', null::int, 'Skip duplicates after using a value, not before.'),
      ('Product of Array Except Self', 106, 28, 'Yes', null::int, 'A dict beats re-scanning: trade memory for a lookup.'),
      ('Two Sum II - Input Array Is Sorted', 106, 31, 'Yes', null::int, 'Naming the variables well made the loop obvious.'),
      ('Best Time to Buy and Sell Stock', 96, 21, 'With hints', null::int, null::text),
      ('3Sum', 89, 42, 'Yes', null::int, null::text),
      ('Trapping Rain Water', 87, 105, 'With solutions', null::int, 'Two pointers needs a proof of which side to move; I guessed at first.'),
      ('Valid Parentheses', 86, 11, 'With hints', null::int, null::text),
      ('Container With Most Water', 82, 45, 'Yes', null::int, 'Clean on the first pass. Wrote the brute force in my head, saw the cost, fixed it.'),
      ('Longest Substring Without Repeating Characters', 77, 25, 'With hints', null::int, 'Grow right, shrink left while the window is invalid.'),
      ('Min Stack', 75, 31, 'Yes', null::int, 'Straightforward once I drew the example on paper first.'),
      ('Binary Search', 74, 10, 'Yes', null::int, 'Easy to over-think. The simple version was right.'),
      ('Largest Rectangle in Histogram', 72, 78, 'With hints', null::int, 'Should have asked the clarifying question about sorted input earlier.'),
      ('Daily Temperatures', 69, 22, 'Yes', null::int, 'Push indices, not values, when the answer needs distance.'),
      ('Reverse Linked List', 65, 11, 'Yes', null::int, null::text),
      ('Search a 2D Matrix', 62, 28, 'With solutions', null::int, 'Solution was shorter than my attempt by half. Need to trust the recurrence.'),
      ('Valid Parentheses', 62, 12, 'Yes', null::int, null::text),
      ('Sliding Window Maximum', 60, 55, 'No', null::int, 'Confused the problem with a similar one and went down the wrong path.'),
      ('Koko Eating Bananas', 58, 47, 'No', null::int, 'Pick the loop invariant before writing lo/hi updates.'),
      ('Merge Two Sorted Lists', 54, 14, 'Yes', null::int, null::text),
      ('Trapping Rain Water', 54, 40, 'With hints', 3, 'Second time, much smoother. Remembered the key insight.'),
      ('Linked List Cycle', 47, 14, 'With hints', null::int, 'Draw the pointers before and after each step.'),
      ('Search a 2D Matrix', 47, 30, 'With hints', null::int, null::text),
      ('Merge k Sorted Lists', 46, 83, 'With solutions', -2, 'Dummy head node removes the special case.'),
      ('Koko Eating Bananas', 39, 25, 'With solutions', null::int, 'Better, still shaky on the edge cases.'),
      ('LRU cache for API responses', 39, 21, 'With hints', null::int, 'I kept solving the wrong subproblem. Re-reading the question helped.'),
      ('Invert Binary Tree', 38, 10, 'Yes', null::int, 'No hints needed. Still slower than I''d like in an interview.'),
      ('Binary Tree Level Order Traversal', 35, 36, 'Yes', null::int, null::text),
      ('Maximum Depth of Binary Tree', 28, 9, 'With hints', null::int, 'Stuck for ten minutes, then a hint about the data structure unlocked it.'),
      ('Linked List Cycle', 27, 8, 'Yes', null::int, null::text),
      ('Validate Binary Search Tree', 27, 15, 'Yes', null::int, null::text),
      ('Binary Tree Maximum Path Sum', 21, 75, 'With solutions', null::int, null::text),
      ('Koko Eating Bananas', 21, 27, 'With hints', null::int, null::text),
      ('Sliding Window Maximum', 21, 47, 'With solutions', null::int, 'Cleaner solution than my first one. Variable names finally make sense.'),
      ('Binary Tree Right Side View', 19, 31, 'Yes', null::int, 'Edge cases (empty input, single element) caught before running.'),
      ('LRU cache for API responses', 19, 18, 'Yes', null::int, null::text),
      ('Search a 2D Matrix', 19, 13, 'Yes', null::int, null::text),
      ('Binary Tree Maximum Path Sum', 15, 39, 'With hints', null::int, 'Peeked at the first line of the hint, then it clicked.'),
      ('Kth Largest Element in an Array', 15, 25, 'Yes', null::int, null::text),
      ('K Closest Points to Origin', 7, 28, 'With hints', null::int, 'Had the right idea but the off-by-one in the loop bounds cost me twenty minutes.'),
      ('Binary Tree Level Order Traversal', 4, 10, 'Yes', null::int, null::text),
      ('Number of Islands', 4, 23, 'With hints', null::int, 'Build the adjacency list first, then it is a standard traversal.'),
      ('Find Median from Data Stream', 3, 38, 'No', null::int, 'Gave up on this one. Will read the solution and come back.'),
      ('Course Schedule', 2, 19, 'With hints', 0, 'Topological order: track in-degrees, process zeros.'),
      ('Merge Intervals', 1, 17, 'Yes', null::int, 'Sort by start, then sweep and merge while they overlap.'),
      ('Binary Tree Maximum Path Sum', 0, 30, 'Yes', null::int, null::text),
      ('K Closest Points to Origin', 0, 18, 'Yes', null::int, 'Solved it without peeking at my notes this time.'),
      ('Maximum Depth of Binary Tree', 0, 5, 'Yes', null::int, null::text)
  ) as v (name, ago, minutes, solved, redo, reflection)
  join public.problems p on p.user_id = uid and p.name = v.name;

  -- Submissions (generated): problem, days ago, seconds after midnight, seconds until the day's last submit,
  -- LeetCode id, verdict, language, code, runtime ms, memory KB, "beats %" for both, tests passed/total,
  -- failing input, output, expected, error. Never in the future: a day whose last submit is not yet
  -- two minutes past moves back as a whole, order and gaps kept.
  insert into public.submissions
    (user_id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb,
     runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output,
     expected_output, error_message, created_at)
  select uid, a.id, t.at, 'leetcode',
         v.ext, v.status, v.lang, v.code, v.runtime, v.memory, v.runtime_pct, v.memory_pct,
         v.passed, v.total, v.input, v.output, v.expected, v.error, t.at
  from (values
      ('Binary Tree Maximum Path Sum', 15, 55374, 3379, '1835609120', 'wrong_answer', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = root.val\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + left + right\n\n        gain(root)\n        return best', null::int, null::int, null::numeric, null::numeric, 2, 96, E'[1,2,3,4,5]', E'15', E'11', null::text),
      ('Binary Tree Maximum Path Sum', 15, 55827, 2926, '1835614100', 'wrong_answer', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = 0\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + max(left, right)\n\n        gain(root)\n        return best', null::int, null::int, null::numeric, null::numeric, 62, 96, E'[-3]', E'0', E'-3', null::text),
      ('Binary Tree Maximum Path Sum', 15, 56275, 2478, '1835619026', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = root.val\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + max(left, right)\n\n        gain(root)\n        return best', 11, 22441, 76.99, 68.29, 96, 96, null::text, null::text, null::text, null::text),
      ('Kth Largest Element in an Array', 15, 58197, 556, '1835640168', 'wrong_answer', 'python3', E'class Solution:\n    def findKthLargest(self, nums: List[int], k: int) -> int:\n        return sorted(nums, reverse=True)[k]', null::int, null::int, null::numeric, null::numeric, 0, 42, E'[3,2,1,5,6,4]\n2', E'4', E'5', null::text),
      ('Kth Largest Element in an Array', 15, 58753, 0, '1835646291', 'accepted', 'python3', E'class Solution:\n    def findKthLargest(self, nums: List[int], k: int) -> int:\n        heap = nums[:k]\n        heapq.heapify(heap)\n        for x in nums[k:]:\n            if x > heap[0]:\n                heapq.heapreplace(heap, x)\n        return heap[0]', 57, 28222, 54.80, 41.74, 42, 42, null::text, null::text, null::text, null::text),
      ('K Closest Points to Origin', 7, 72848, 552, '1843801333', 'wrong_answer', 'python3', E'class Solution:\n    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:\n        heap = []\n        for x, y in points:\n            dist = x * x + y * y\n            if len(heap) < k:\n                heapq.heappush(heap, (dist, x, y))\n            elif dist < heap[0][0]:\n                heapq.heapreplace(heap, (dist, x, y))\n        return [[x, y] for _, x, y in heap]', null::int, null::int, null::numeric, null::numeric, 1, 87, E'[[3,3],[5,-1],[-2,4]]\n2', E'[[3,3],[5,-1]]', E'[[-2,4],[3,3]]', null::text),
      ('K Closest Points to Origin', 7, 73400, 0, '1843807402', 'accepted', 'python3', E'class Solution:\n    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:\n        heap = []\n        for x, y in points:\n            dist = -(x * x + y * y)\n            if len(heap) < k:\n                heapq.heappush(heap, (dist, x, y))\n            elif dist > heap[0][0]:\n                heapq.heapreplace(heap, (dist, x, y))\n        return [[x, y] for _, x, y in heap]', 48, 21739, 45.44, 70.83, 87, 87, null::text, null::text, null::text, null::text),
      ('Binary Tree Level Order Traversal', 4, 61418, 2339, '1846675607', 'runtime_error', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:\n        levels = []\n        queue = deque([root])\n        while queue:\n            level = []\n            for _ in range(len(queue)):\n                node = queue.popleft()\n                level.append(node.val)\n                if node.left:\n                    queue.append(node.left)\n                if node.right:\n                    queue.append(node.right)\n            levels.append(level)\n        return levels', null::int, null::int, null::numeric, null::numeric, 2, 35, E'[]', null::text, null::text, E'AttributeError: ''NoneType'' object has no attribute ''val''\n    level.append(node.val)\n                 ^^^^^^^^\nLine 15 in levelOrder (Solution.py)\n    ret = Solution().levelOrder(param_1)\n          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\nLine 50 in _driver (Solution.py)\n    _driver()\nLine 61 in <module> (Solution.py)'),
      ('Binary Tree Level Order Traversal', 4, 61540, 2217, '1846676945', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:\n        if not root:\n            return []\n        levels = []\n        queue = deque([root])\n        while queue:\n            level = []\n            for _ in range(len(queue)):\n                node = queue.popleft()\n                level.append(node.val)\n                if node.left:\n                    queue.append(node.left)\n                if node.right:\n                    queue.append(node.right)\n            levels.append(level)\n        return levels', 3, 18269, 38.80, 53.97, 35, 35, null::text, null::text, null::text, null::text),
      ('Binary Tree Level Order Traversal', 4, 61665, 2092, '1846678324', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:\n        if not root:\n            return []\n        levels = []\n        queue = deque([root])\n        while queue:\n            level = []\n            for _ in range(len(queue)):\n                node = queue.popleft()\n                level.append(node.val)\n                if node.left:\n                    queue.append(node.left)\n                if node.right:\n                    queue.append(node.right)\n            levels.append(level)\n        return levels', 1, 18132, 73.89, 76.16, 35, 35, null::text, null::text, null::text, null::text),
      ('Number of Islands', 4, 63215, 542, '1846695368', 'runtime_error', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', null::int, null::int, null::numeric, null::numeric, 0, 49, E'[["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]', null::text, null::text, E'RecursionError: maximum recursion depth exceeded\n    if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\nLine 6 in sink (Solution.py)\n    sink(r + 1, c)\nLine 8 in sink (Solution.py)\n    sink(r - 1, c)\nLine 9 in sink (Solution.py)\n  [Previous line repeated 995 more times]\n    sink(r, c)\nLine 18 in numIslands (Solution.py)'),
      ('Number of Islands', 4, 63757, 0, '1846701333', 'accepted', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            grid[r][c] = "0"\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', 204, 19575, 74.26, 54.48, 49, 49, null::text, null::text, null::text, null::text),
      ('Course Schedule', 2, 34911, 355, '1848384021', 'wrong_answer', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = defaultdict(list)\n        for course, pre in prerequisites:\n            graph[course].append(pre)\n        visited = set()\n\n        def dfs(course: int) -> bool:\n            if course in visited:\n                return True\n            visited.add(course)\n            return all(dfs(pre) for pre in graph[course])\n\n        return all(dfs(c) for c in range(numCourses))', null::int, null::int, null::numeric, null::numeric, 1, 54, E'2\n[[1,0],[0,1]]', E'true', E'false', null::text),
      ('Course Schedule', 2, 35078, 188, '1848385861', 'accepted', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = [[] for _ in range(numCourses)]\n        indegree = [0] * numCourses\n        for course, pre in prerequisites:\n            graph[pre].append(course)\n            indegree[course] += 1\n\n        queue = deque(c for c in range(numCourses) if indegree[c] == 0)\n        taken = 0\n        while queue:\n            course = queue.popleft()\n            taken += 1\n            for nxt in graph[course]:\n                indegree[nxt] -= 1\n                if indegree[nxt] == 0:\n                    queue.append(nxt)\n        return taken == numCourses', 5, 18450, 90.10, 90.18, 54, 54, null::text, null::text, null::text, null::text),
      ('Course Schedule', 2, 35266, 0, '1848387927', 'accepted', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = [[] for _ in range(numCourses)]\n        indegree = [0] * numCourses\n        for course, pre in prerequisites:\n            graph[pre].append(course)\n            indegree[course] += 1\n\n        queue = deque(c for c in range(numCourses) if indegree[c] == 0)\n        taken = 0\n        while queue:\n            course = queue.popleft()\n            taken += 1\n            for nxt in graph[course]:\n                indegree[nxt] -= 1\n                if indegree[nxt] == 0:\n                    queue.append(nxt)\n        return taken == numCourses', 4, 19022, 96.20, 35.95, 54, 54, null::text, null::text, null::text, null::text),
      ('Merge Intervals', 1, 55315, 0, '1849608473', 'accepted', 'python3', E'class Solution:\n    def merge(self, intervals: List[List[int]]) -> List[List[int]]:\n        intervals.sort(key=lambda iv: iv[0])\n        merged = [intervals[0]]\n        for start, end in intervals[1:]:\n            if start <= merged[-1][1]:\n                merged[-1][1] = max(merged[-1][1], end)\n            else:\n                merged.append([start, end])\n        return merged', 8, 20207, 59.77, 71.48, 172, 172, null::text, null::text, null::text, null::text),
      ('Binary Tree Maximum Path Sum', 0, 50034, 2996, '1850550378', 'wrong_answer', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = root.val\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + left + right\n\n        gain(root)\n        return best', null::int, null::int, null::numeric, null::numeric, 2, 96, E'[1,2,3,4,5]', E'15', E'11', null::text),
      ('Binary Tree Maximum Path Sum', 0, 50663, 2367, '1850557300', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = root.val\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + max(left, right)\n\n        gain(root)\n        return best', 15, 22754, 54.17, 56.19, 96, 96, null::text, null::text, null::text, null::text),
      ('K Closest Points to Origin', 0, 52089, 941, '1850572984', 'wrong_answer', 'python3', E'class Solution:\n    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:\n        heap = []\n        for x, y in points:\n            dist = x * x + y * y\n            if len(heap) < k:\n                heapq.heappush(heap, (dist, x, y))\n            elif dist < heap[0][0]:\n                heapq.heapreplace(heap, (dist, x, y))\n        return [[x, y] for _, x, y in heap]', null::int, null::int, null::numeric, null::numeric, 1, 87, E'[[3,3],[5,-1],[-2,4]]\n2', E'[[3,3],[5,-1]]', E'[[-2,4],[3,3]]', null::text),
      ('K Closest Points to Origin', 0, 52507, 523, '1850577584', 'accepted', 'python3', E'class Solution:\n    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:\n        heap = []\n        for x, y in points:\n            dist = -(x * x + y * y)\n            if len(heap) < k:\n                heapq.heappush(heap, (dist, x, y))\n            elif dist > heap[0][0]:\n                heapq.heapreplace(heap, (dist, x, y))\n        return [[x, y] for _, x, y in heap]', 57, 22305, 29.23, 24.22, 87, 87, null::text, null::text, null::text, null::text),
      ('Maximum Depth of Binary Tree', 0, 53030, 0, '1850583332', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxDepth(self, root: Optional[TreeNode]) -> int:\n        if not root:\n            return 0\n        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))', 2, 19095, 80.19, 47.80, 39, 39, null::text, null::text, null::text, null::text)
  ) as v (name, ago, at, lead, ext, status, lang, code, runtime, memory, runtime_pct, memory_pct,
          passed, total, input, output, expected, error)
  cross join lateral (
    select least((current_date - v.ago)::timestamptz + make_interval(secs => v.at),
               now() - make_interval(secs => v.lead + 120)) as at
  ) t
  join public.problems p on p.user_id = uid and p.name = v.name
  join public.attempts a
    on a.user_id = uid and a.problem_id = p.id and a.attempted_on = current_date - v.ago;

  -- Templates (generated)
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
      ('Sliding Window (variable size)', 'Sliding Window', E'- "longest / shortest subarray or substring such that …"\n- A contiguous range with a constraint that can be checked incrementally\n- Array or string, all-positive numbers', E'- Two indices `left`, `right`\n- Hash map or counter for what is inside the window', 'O(n): each index moves right at most once.', 'O(k) for the window contents.', E'- Fixed size: shrink exactly when the window is longer than k\n- "At most K distinct": shrink while distinct > K\n- Minimum window: shrink while valid, record the best', E'- Update the answer **after** shrinking (longest) or **while valid** (shortest)\n- Negative numbers break the monotonic shrink logic'),
      ('Two Pointers (opposite ends)', 'Two Pointers', E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction', E'- Array or string, two indices', 'O(n) after an optional O(n log n) sort.', 'O(1) extra.', E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)', E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess'),
      ('Binary Search (on the answer)', 'Binary Search', E'- "Minimum X such that …" with a monotonic yes/no check\n- Sorted or rotated sorted input\n- n up to 10^9 or "minimise the maximum"', E'- Integers `lo`, `hi`; a feasibility function', 'O(log range × cost of the check).', 'O(1).', E'- Classic index search in a sorted array\n- Rotated array: compare mid with the right end\n- Search a 2D matrix as one flattened list', E'- Off-by-one in `lo`/`hi` updates: pick a loop invariant first\n- `mid = lo + (hi - lo) // 2` is safe in other languages'),
      ('Tree BFS (level-order)', 'Trees', E'- "Level by level", "right side view", "shortest path in an unweighted tree"\n- Anything asking for the depth or width of a level', E'- Queue (`collections.deque`)', 'O(n): every node is enqueued once.', 'O(w), the widest level.', E'- Zig-zag: reverse every other level\n- Multi-source BFS on grids (rotting oranges)', E'- Snapshot `len(queue)` before the level loop\n- `list.pop(0)` is O(n): use a deque'),
      ('Intervals (sort, then sweep)', 'Intervals', E'- "Merge", "insert", "overlap", "meeting rooms", "calendar"\n- Ranges of time or numbers given as `[start, end]` pairs', E'- The list itself, sorted by start\n- Min-heap of end times for "how many at once"', 'O(n log n), dominated by the sort.', 'O(n) for the output.', E'- Merge: extend the last interval while the next one starts before it ends\n- Meeting Rooms II: heap of end times, or sort starts and ends separately', E'- Sort by **start**, then compare with the previous **end**\n- Touching intervals (`[1,2]`, `[2,3]`): decide whether they overlap'),
      ('Monotonic Stack', 'Stack', E'- "Next greater / warmer / smaller element"\n- For each element, the nearest element on one side that beats it\n- Histogram and skyline style questions', E'- A list used as a stack, holding indices', 'O(n): every index is pushed and popped once.', 'O(n) for the stack.', E'- Decreasing stack for next greater; increasing for next smaller\n- Sentinel at the end to flush the stack (Largest Rectangle in Histogram)', E'- Store indices, not values, whenever the answer needs a distance\n- Decide whether equal values pop or stay'),
      ('Top K with a Heap', 'Heap / Prio Queue', E'- "K largest / smallest / most frequent / closest"\n- A stream where you only need the best few\n- Sorting everything is O(n log n) and k is small', E'- `heapq` (a min-heap) of size k\n- Counter for frequencies', 'O(n log k).', 'O(k).', E'- Keep a min-heap of size k for the k largest\n- Negate values for a max-heap in Python\n- Bucket sort by frequency when counts are bounded by n', E'- `heapq` is a min-heap: the top is the smallest, not the largest\n- Push tuples `(priority, item)`; ties compare the second element')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, 0
  from (values
      ('Sliding Window (variable size)', 'Longest substring without repeating characters', E'def longest_unique(s):\n    seen, left, best = {}, 0, 0\n    for right, ch in enumerate(s):\n        if ch in seen and seen[ch] >= left:\n            left = seen[ch] + 1          # shrink past the repeat\n        seen[ch] = right\n        best = max(best, right - left + 1)\n    return best'),
      ('Two Pointers (opposite ends)', '3Sum', E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out'),
      ('Binary Search (on the answer)', 'Koko eating bananas', E'def min_speed(piles, hours):\n    lo, hi = 1, max(piles)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower\n            hi = mid\n        else:\n            lo = mid + 1\n    return lo'),
      ('Tree BFS (level-order)', 'Level by level', E'from collections import deque\n\ndef level_order(root):\n    if not root:\n        return []\n    out, queue = [], deque([root])\n    while queue:\n        level = []\n        for _ in range(len(queue)):      # snapshot the level size\n            node = queue.popleft()\n            level.append(node.val)\n            if node.left:\n                queue.append(node.left)\n            if node.right:\n                queue.append(node.right)\n        out.append(level)\n    return out'),
      ('Intervals (sort, then sweep)', 'Merge intervals', E'def merge(intervals):\n    intervals.sort(key=lambda iv: iv[0])\n    out = []\n    for start, end in intervals:\n        if out and start <= out[-1][1]:      # overlaps the last one\n            out[-1][1] = max(out[-1][1], end)\n        else:\n            out.append([start, end])\n    return out'),
      ('Monotonic Stack', 'Daily temperatures', E'def daily_temperatures(temps):\n    out = [0] * len(temps)\n    stack = []                           # indices, temperatures decreasing\n    for i, t in enumerate(temps):\n        while stack and temps[stack[-1]] < t:\n            j = stack.pop()\n            out[j] = i - j               # days until a warmer one\n        stack.append(i)\n    return out'),
      ('Top K with a Heap', 'Kth largest element', E'import heapq\n\ndef kth_largest(nums, k):\n    heap = []                            # min-heap holding the k largest so far\n    for x in nums:\n        heapq.heappush(heap, x)\n        if len(heap) > k:\n            heapq.heappop(heap)\n    return heap[0]')
  ) as v (template, title, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns (generated)
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Sorted input hints at two pointers or binary search', 'Choosing a technique', 'If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.', 'Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.', '3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.', 'Sorting destroys original indices (Two Sum asks for indices): use a hash map there.'),
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window', 'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.', 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.', 'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).', 'Updating in the wrong place gives answers that are off by one element and pass the samples.'),
    (uid, 'Binary search on the answer', 'Binary search', 'If you can write `feasible(x)` that is monotonic in x, binary search the smallest (or largest) x that works.', 'The search space is the answer range, not the input array.', 'Koko Eating Bananas: feasible(speed) = total hours <= h.', 'A non-monotonic check silently returns a wrong answer; test it on both ends first.'),
    (uid, 'Monotonic stack: pop while the new value beats the top', 'Stack', 'Keep a stack of candidates in sorted order; each new element pops everything it dominates and resolves them.', 'Each index is pushed and popped once, so the whole scan is O(n) even though there is a loop inside the loop.', 'Daily Temperatures: store indices, pop while today is warmer, answer = today - popped index.', 'Store indices, not values, whenever the answer needs a distance.'),
    (uid, 'Overlap questions start with a sort by start time', 'Choosing a technique', 'For anything about overlapping ranges, sort by start first; then one sweep comparing each start with the previous end is enough.', 'Once sorted, overlaps can only happen between neighbours, so no pair needs to be compared twice.', 'Merge Intervals, Meeting Rooms.', 'Sorting by end time is a different (greedy) problem: check what the question maximises.'),
    (uid, 'Top K: keep a heap of size k, not a sorted copy', 'Heap', 'When only the best k matter, keep a min-heap of size k and evict the smallest when it grows past k.', 'Each push or pop costs O(log k), so n items cost O(n log k) instead of sorting all of them.', 'Kth Largest Element in an Array: the heap root is the answer.', 'A min-heap keeps the k LARGEST; reaching for a max-heap here is the usual mistake.');

  -- Links (generated): resolved by name; the trigger normalises the order of each pair
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
      ('template', 'Sliding Window (variable size)', 'topic', 'Sliding Window'),
      ('problem', 'Longest Substring Without Repeating Characters', 'template', 'Sliding Window (variable size)'),
      ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
      ('problem', '3Sum', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Container With Most Water', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Two Sum II - Input Array Is Sorted', 'template', 'Two Pointers (opposite ends)'),
      ('template', 'Binary Search (on the answer)', 'topic', 'Binary Search'),
      ('problem', 'Binary Search', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Koko Eating Bananas', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Search a 2D Matrix', 'template', 'Binary Search (on the answer)'),
      ('template', 'Tree BFS (level-order)', 'topic', 'Trees'),
      ('problem', 'Binary Tree Level Order Traversal', 'template', 'Tree BFS (level-order)'),
      ('problem', 'Binary Tree Right Side View', 'template', 'Tree BFS (level-order)'),
      ('problem', 'Number of Islands', 'template', 'Tree BFS (level-order)'),
      ('template', 'Intervals (sort, then sweep)', 'topic', 'Intervals'),
      ('problem', 'Merge Intervals', 'template', 'Intervals (sort, then sweep)'),
      ('template', 'Monotonic Stack', 'topic', 'Stack'),
      ('problem', 'Daily Temperatures', 'template', 'Monotonic Stack'),
      ('problem', 'Largest Rectangle in Histogram', 'template', 'Monotonic Stack'),
      ('template', 'Top K with a Heap', 'topic', 'Heap / Prio Queue'),
      ('problem', 'Kth Largest Element in an Array', 'template', 'Top K with a Heap'),
      ('problem', 'K Closest Points to Origin', 'template', 'Top K with a Heap'),
      ('problem', 'Top K Frequent Elements', 'template', 'Top K with a Heap'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'topic', 'Two Pointers'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Two Pointers (opposite ends)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', '3Sum'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', 'Two Sum II - Input Array Is Sorted'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'template', 'Sliding Window (variable size)'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Longest Substring Without Repeating Characters'),
      ('pattern', 'Binary search on the answer', 'topic', 'Binary Search'),
      ('pattern', 'Binary search on the answer', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Binary search on the answer', 'problem', 'Koko Eating Bananas'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'topic', 'Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'template', 'Monotonic Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'problem', 'Daily Temperatures'),
      ('pattern', 'Overlap questions start with a sort by start time', 'topic', 'Intervals'),
      ('pattern', 'Overlap questions start with a sort by start time', 'template', 'Intervals (sort, then sweep)'),
      ('pattern', 'Overlap questions start with a sort by start time', 'problem', 'Merge Intervals'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'topic', 'Heap / Prio Queue'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'template', 'Top K with a Heap'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'problem', 'Kth Largest Element in an Array'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'problem', 'Top K Frequent Elements'),
      ('problem', 'Two Sum', 'template', 'Hash Map'),
      ('problem', 'Group Anagrams', 'template', 'Hash Map'),
      ('problem', 'Contains Duplicate', 'template', 'Hash Map'),
      ('problem', 'Valid Anagram', 'template', 'Hash Map'),
      ('problem', 'Top K Frequent Elements', 'template', 'Hash Map')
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
end
$persona$;
-- END GENERATED peter@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED lulu@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000004';
begin
  if coalesce(current_setting('leetlog.only_persona', true), '') not in ('', 'lulu@leetlog.test') then
    return;
  end if;

  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', 169),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', 169),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', 168),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', 165),
      ('Longest Consecutive Sequence', 128, 'https://leetcode.com/problems/longest-consecutive-sequence/', 'Medium', 'Arrays & Hashing', 160),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', 160),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', 157),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', 152),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', 150),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', 150),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', 142),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', 141),
      ('Longest Repeating Character Replacement', 424, 'https://leetcode.com/problems/longest-repeating-character-replacement/', 'Medium', 'Sliding Window', 140),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', 140),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', 137),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', 135),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', 133),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', 133),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', 126),
      ('Find Minimum in Rotated Sorted Array', 153, 'https://leetcode.com/problems/find-minimum-in-rotated-sorted-array/', 'Medium', 'Binary Search', 123),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', 99),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', 94),
      ('Reorder List', 143, 'https://leetcode.com/problems/reorder-list/', 'Medium', 'Linked List', 91),
      ('Remove Nth Node From End of List', 19, 'https://leetcode.com/problems/remove-nth-node-from-end-of-list/', 'Medium', 'Linked List', 89),
      ('LRU Cache', 146, 'https://leetcode.com/problems/lru-cache/', 'Medium', 'Linked List', 88),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', 84),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', 78),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', 75),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', 73),
      ('Count Good Nodes in Binary Tree', 1448, 'https://leetcode.com/problems/count-good-nodes-in-binary-tree/', 'Medium', 'Trees', 70),
      ('Kth Smallest Element in a BST', 230, 'https://leetcode.com/problems/kth-smallest-element-in-a-bst/', 'Medium', 'Trees', 67),
      ('Retry queue with exponential backoff', null::int, null::text, 'Medium', 'Heap / Prio Queue', 65),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', 35),
      ('K Closest Points to Origin', 973, 'https://leetcode.com/problems/k-closest-points-to-origin/', 'Medium', 'Heap / Prio Queue', 34),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', 31),
      ('Combination Sum', 39, 'https://leetcode.com/problems/combination-sum/', 'Medium', 'Backtracking', 30),
      ('Permutations', 46, 'https://leetcode.com/problems/permutations/', 'Medium', 'Backtracking', 29),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', 28),
      ('Max Area of Island', 695, 'https://leetcode.com/problems/max-area-of-island/', 'Medium', 'Graphs', 26),
      ('Rotting Oranges', 994, 'https://leetcode.com/problems/rotting-oranges/', 'Medium', 'Graphs', 23),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', 21),
      ('Climbing Stairs', 70, 'https://leetcode.com/problems/climbing-stairs/', 'Easy', '1-D DP', 19),
      ('House Robber', 198, 'https://leetcode.com/problems/house-robber/', 'Medium', '1-D DP', 16),
      ('Coin Change', 322, 'https://leetcode.com/problems/coin-change/', 'Medium', '1-D DP', 9),
      ('Longest Increasing Subsequence', 300, 'https://leetcode.com/problems/longest-increasing-subsequence/', 'Medium', '1-D DP', 4),
      ('Merge Intervals', 56, 'https://leetcode.com/problems/merge-intervals/', 'Medium', 'Intervals', 2),
      ('Binary Tree Maximum Path Sum', 124, 'https://leetcode.com/problems/binary-tree-maximum-path-sum/', 'Hard', 'Trees', 1)
  ) as v (name, num, url, diff, topic, created)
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

  -- Submissions (generated): problem, days ago, seconds after midnight, seconds until the day's last submit,
  -- LeetCode id, verdict, language, code, runtime ms, memory KB, "beats %" for both, tests passed/total,
  -- failing input, output, expected, error. Never in the future: a day whose last submit is not yet
  -- two minutes past moves back as a whole, order and gaps kept.
  insert into public.submissions
    (user_id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb,
     runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output,
     expected_output, error_message, created_at)
  select uid, a.id, t.at, 'leetcode',
         v.ext, v.status, v.lang, v.code, v.runtime, v.memory, v.runtime_pct, v.memory_pct,
         v.passed, v.total, v.input, v.output, v.expected, v.error, t.at
  from (values
      ('Climbing Stairs', 19, 31074, 0, '1831341822', 'accepted', 'python3', E'class Solution:\n    def climbStairs(self, n: int) -> int:\n        one, two = 1, 1\n        for _ in range(n - 1):\n            one, two = one + two, one\n        return one', 0, 17760, 100.00, 47.77, 45, 45, null::text, null::text, null::text, null::text),
      ('Combination Sum', 16, 75062, 2186, '1834825686', 'accepted', 'python3', E'class Solution:\n    def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:\n        result = []\n        combo = []\n\n        def backtrack(start: int, remaining: int) -> None:\n            if remaining == 0:\n                result.append(combo[:])\n                return\n            for i in range(start, len(candidates)):\n                if candidates[i] <= remaining:\n                    combo.append(candidates[i])\n                    backtrack(i, remaining - candidates[i])\n                    combo.pop()\n\n        backtrack(0, target)\n        return result', 48, 17872, 49.63, 43.07, 160, 160, null::text, null::text, null::text, null::text),
      ('House Robber', 16, 77248, 0, '1834849736', 'accepted', 'python3', E'class Solution:\n    def rob(self, nums: List[int]) -> int:\n        prev = curr = 0\n        for x in nums:\n            prev, curr = curr, max(curr, prev + x)\n        return curr', 0, 17829, 100.00, 37.05, 70, 70, null::text, null::text, null::text, null::text),
      ('Coin Change', 9, 58590, 3149, '1841644497', 'accepted', 'python3', E'class Solution:\n    def coinChange(self, coins: List[int], amount: int) -> int:\n        fewest = [0] + [amount + 1] * amount\n        for total in range(1, amount + 1):\n            for coin in coins:\n                if coin <= total:\n                    fewest[total] = min(fewest[total], fewest[total - coin] + 1)\n        return fewest[amount] if fewest[amount] <= amount else -1', 833, 18357, 26.60, 26.83, 189, 189, null::text, null::text, null::text, null::text),
      ('Course Schedule', 9, 59639, 2100, '1841656030', 'accepted', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = [[] for _ in range(numCourses)]\n        indegree = [0] * numCourses\n        for course, pre in prerequisites:\n            graph[pre].append(course)\n            indegree[course] += 1\n\n        queue = deque(c for c in range(numCourses) if indegree[c] == 0)\n        taken = 0\n        while queue:\n            course = queue.popleft()\n            taken += 1\n            for nxt in graph[course]:\n                indegree[nxt] -= 1\n                if indegree[nxt] == 0:\n                    queue.append(nxt)\n        return taken == numCourses', 10, 18980, 42.37, 40.20, 54, 54, null::text, null::text, null::text, null::text),
      ('Course Schedule', 9, 59923, 1816, '1841659153', 'accepted', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = [[] for _ in range(numCourses)]\n        indegree = [0] * numCourses\n        for course, pre in prerequisites:\n            graph[pre].append(course)\n            indegree[course] += 1\n\n        queue = deque(c for c in range(numCourses) if indegree[c] == 0)\n        taken = 0\n        while queue:\n            course = queue.popleft()\n            taken += 1\n            for nxt in graph[course]:\n                indegree[nxt] -= 1\n                if indegree[nxt] == 0:\n                    queue.append(nxt)\n        return taken == numCourses', 6, 18765, 74.07, 60.23, 54, 54, null::text, null::text, null::text, null::text),
      ('Number of Islands', 9, 61739, 0, '1841679133', 'accepted', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            grid[r][c] = "0"\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', 221, 19392, 57.37, 72.23, 49, 49, null::text, null::text, null::text, null::text),
      ('Longest Increasing Subsequence', 4, 65159, 563, '1846716754', 'wrong_answer', 'python3', E'class Solution:\n    def lengthOfLIS(self, nums: List[int]) -> int:\n        tails = []\n        for x in nums:\n            i = bisect_right(tails, x)\n            if i == len(tails):\n                tails.append(x)\n            else:\n                tails[i] = x\n        return len(tails)', null::int, null::int, null::numeric, null::numeric, 2, 55, E'[7,7,7,7,7,7,7]', E'7', E'1', null::text),
      ('Longest Increasing Subsequence', 4, 65432, 290, '1846719754', 'accepted', 'python3', E'class Solution:\n    def lengthOfLIS(self, nums: List[int]) -> int:\n        tails = []\n        for x in nums:\n            i = bisect_left(tails, x)\n            if i == len(tails):\n                tails.append(x)\n            else:\n                tails[i] = x\n        return len(tails)', 3, 18278, 69.20, 27.15, 55, 55, null::text, null::text, null::text, null::text),
      ('Longest Increasing Subsequence', 4, 65722, 0, '1846722946', 'accepted', 'python3', E'class Solution:\n    def lengthOfLIS(self, nums: List[int]) -> int:\n        tails = []\n        for x in nums:\n            i = bisect_left(tails, x)\n            if i == len(tails):\n                tails.append(x)\n            else:\n                tails[i] = x\n        return len(tails)', 2, 18268, 78.21, 29.02, 55, 55, null::text, null::text, null::text, null::text),
      ('Merge Intervals', 2, 60866, 403, '1848669527', 'wrong_answer', 'python3', E'class Solution:\n    def merge(self, intervals: List[List[int]]) -> List[List[int]]:\n        intervals.sort(key=lambda iv: iv[0])\n        merged = [intervals[0]]\n        for start, end in intervals[1:]:\n            if start < merged[-1][1]:\n                merged[-1][1] = max(merged[-1][1], end)\n            else:\n                merged.append([start, end])\n        return merged', null::int, null::int, null::numeric, null::numeric, 1, 172, E'[[1,4],[4,5]]', E'[[1,4],[4,5]]', E'[[1,5]]', null::text),
      ('Merge Intervals', 2, 61087, 182, '1848671965', 'wrong_answer', 'python3', E'class Solution:\n    def merge(self, intervals: List[List[int]]) -> List[List[int]]:\n        intervals.sort(key=lambda iv: iv[0])\n        merged = [intervals[0]]\n        for start, end in intervals[1:]:\n            if start <= merged[-1][1]:\n                merged[-1][1] = end\n            else:\n                merged.append([start, end])\n        return merged', null::int, null::int, null::numeric, null::numeric, 118, 172, E'[[1,4],[2,3]]', E'[[1,3]]', E'[[1,4]]', null::text),
      ('Merge Intervals', 2, 61269, 0, '1848673966', 'accepted', 'python3', E'class Solution:\n    def merge(self, intervals: List[List[int]]) -> List[List[int]]:\n        intervals.sort(key=lambda iv: iv[0])\n        merged = [intervals[0]]\n        for start, end in intervals[1:]:\n            if start <= merged[-1][1]:\n                merged[-1][1] = max(merged[-1][1], end)\n            else:\n                merged.append([start, end])\n        return merged', 12, 20030, 19.77, 91.61, 172, 172, null::text, null::text, null::text, null::text),
      ('Binary Tree Maximum Path Sum', 1, 61279, 0, '1849674073', 'wrong_answer', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxPathSum(self, root: Optional[TreeNode]) -> int:\n        best = 0\n\n        def gain(node: Optional[TreeNode]) -> int:\n            nonlocal best\n            if not node:\n                return 0\n            left = max(gain(node.left), 0)\n            right = max(gain(node.right), 0)\n            best = max(best, node.val + left + right)\n            return node.val + max(left, right)\n\n        gain(root)\n        return best', null::int, null::int, null::numeric, null::numeric, 62, 96, E'[-3]', E'0', E'-3', null::text),
      ('Combination Sum', 0, 65052, 0, '1850715581', 'accepted', 'python3', E'class Solution:\n    def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:\n        result = []\n        combo = []\n\n        def backtrack(start: int, remaining: int) -> None:\n            if remaining == 0:\n                result.append(combo[:])\n                return\n            for i in range(start, len(candidates)):\n                if candidates[i] <= remaining:\n                    combo.append(candidates[i])\n                    backtrack(i, remaining - candidates[i])\n                    combo.pop()\n\n        backtrack(0, target)\n        return result', 40, 17793, 74.00, 55.83, 160, 160, null::text, null::text, null::text, null::text)
  ) as v (name, ago, at, lead, ext, status, lang, code, runtime, memory, runtime_pct, memory_pct,
          passed, total, input, output, expected, error)
  cross join lateral (
    select least((current_date - v.ago)::timestamptz + make_interval(secs => v.at),
               now() - make_interval(secs => v.lead + 120)) as at
  ) t
  join public.problems p on p.user_id = uid and p.name = v.name
  join public.attempts a
    on a.user_id = uid and a.problem_id = p.id and a.attempted_on = current_date - v.ago;

  -- Templates (generated)
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
      ('Sliding Window (variable size)', 'Sliding Window', E'- "longest / shortest subarray or substring such that …"\n- A contiguous range with a constraint that can be checked incrementally\n- Array or string, all-positive numbers', E'- Two indices `left`, `right`\n- Hash map or counter for what is inside the window', 'O(n): each index moves right at most once.', 'O(k) for the window contents.', E'- Fixed size: shrink exactly when the window is longer than k\n- "At most K distinct": shrink while distinct > K\n- Minimum window: shrink while valid, record the best', E'- Update the answer **after** shrinking (longest) or **while valid** (shortest)\n- Negative numbers break the monotonic shrink logic'),
      ('Two Pointers (opposite ends)', 'Two Pointers', E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction', E'- Array or string, two indices', 'O(n) after an optional O(n log n) sort.', 'O(1) extra.', E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)', E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess'),
      ('Binary Search (on the answer)', 'Binary Search', E'- "Minimum X such that …" with a monotonic yes/no check\n- Sorted or rotated sorted input\n- n up to 10^9 or "minimise the maximum"', E'- Integers `lo`, `hi`; a feasibility function', 'O(log range × cost of the check).', 'O(1).', E'- Classic index search in a sorted array\n- Rotated array: compare mid with the right end\n- Search a 2D matrix as one flattened list', E'- Off-by-one in `lo`/`hi` updates: pick a loop invariant first\n- `mid = lo + (hi - lo) // 2` is safe in other languages'),
      ('Tree BFS (level-order)', 'Trees', E'- "Level by level", "right side view", "shortest path in an unweighted tree"\n- Anything asking for the depth or width of a level', E'- Queue (`collections.deque`)', 'O(n): every node is enqueued once.', 'O(w), the widest level.', E'- Zig-zag: reverse every other level\n- Multi-source BFS on grids (rotting oranges)', E'- Snapshot `len(queue)` before the level loop\n- `list.pop(0)` is O(n): use a deque'),
      ('Intervals (sort, then sweep)', 'Intervals', E'- "Merge", "insert", "overlap", "meeting rooms", "calendar"\n- Ranges of time or numbers given as `[start, end]` pairs', E'- The list itself, sorted by start\n- Min-heap of end times for "how many at once"', 'O(n log n), dominated by the sort.', 'O(n) for the output.', E'- Merge: extend the last interval while the next one starts before it ends\n- Meeting Rooms II: heap of end times, or sort starts and ends separately', E'- Sort by **start**, then compare with the previous **end**\n- Touching intervals (`[1,2]`, `[2,3]`): decide whether they overlap'),
      ('Monotonic Stack', 'Stack', E'- "Next greater / warmer / smaller element"\n- For each element, the nearest element on one side that beats it\n- Histogram and skyline style questions', E'- A list used as a stack, holding indices', 'O(n): every index is pushed and popped once.', 'O(n) for the stack.', E'- Decreasing stack for next greater; increasing for next smaller\n- Sentinel at the end to flush the stack (Largest Rectangle in Histogram)', E'- Store indices, not values, whenever the answer needs a distance\n- Decide whether equal values pop or stay'),
      ('Fast and Slow Pointers', 'Linked List', E'- "Cycle", "middle of the list", "nth from the end"\n- A linked list or a sequence that revisits itself\n- The brute force stores visited nodes in a set', E'- Two node references `slow` and `fast`', 'O(n).', 'O(1) extra.', E'- Middle: fast moves two, slow moves one\n- Nth from the end: advance one pointer n steps first\n- Cycle start: reset one pointer to the head after they meet', E'- Check `fast and fast.next` before moving two steps\n- A dummy head node removes the special case for deleting the first node'),
      ('Top K with a Heap', 'Heap / Prio Queue', E'- "K largest / smallest / most frequent / closest"\n- A stream where you only need the best few\n- Sorting everything is O(n log n) and k is small', E'- `heapq` (a min-heap) of size k\n- Counter for frequencies', 'O(n log k).', 'O(k).', E'- Keep a min-heap of size k for the k largest\n- Negate values for a max-heap in Python\n- Bucket sort by frequency when counts are bounded by n', E'- `heapq` is a min-heap: the top is the smallest, not the largest\n- Push tuples `(priority, item)`; ties compare the second element'),
      ('DFS on a Tree or Grid', 'Graphs', E'- "Connected region", "number of islands", "flood fill"\n- A grid where neighbours are the four directions\n- A tree question answered from the answers of the children', E'- Recursion, or an explicit stack\n- A `seen` set, or overwrite the cell', 'O(rows × cols) or O(n).', 'O(depth) for the recursion.', E'- Count regions: start a DFS at every unvisited land cell\n- Return a value up the tree (max depth, diameter)', E'- Mark a cell visited when you add it, not when you pop it\n- Deep recursion hits Python''s limit on large grids: use a stack'),
      ('Backtracking (choose, explore, undo)', 'Backtracking', E'- "All subsets / permutations / combinations"\n- Build an answer one decision at a time and prune dead ends\n- n is small (up to about 20)', E'- A `path` list that grows and shrinks\n- A result list', 'O(2^n) or O(n!) in the worst case.', 'O(n) for the path and the recursion.', E'- Subsets: include or skip each element\n- Combination sum: pass the start index so order does not matter\n- Permutations: track which elements are used', E'- Append a **copy** of the path (`path[:]`), not the path itself\n- Always undo the choice after the recursive call'),
      ('1-D DP (two states)', '1-D DP', E'- "Maximum / minimum / number of ways" with overlapping subproblems\n- The answer at i depends only on a few earlier answers\n- A recursive brute force that repeats the same calls', E'- Two variables, or an array `dp` of length n + 1', 'O(n) or O(n × amount) for coin-like problems.', 'O(1) with two variables, O(n) with a table.', E'- Fibonacci style: `dp[i] = dp[i-1] + dp[i-2]` (Climbing Stairs)\n- Take or skip: `dp[i] = max(dp[i-1], dp[i-2] + x)` (House Robber)\n- Unbounded choices over amounts (Coin Change)', E'- Write the array version first; compress only once it passes\n- Initialise with infinity for minimums, not zero')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, 0
  from (values
      ('Sliding Window (variable size)', 'Longest substring without repeating characters', E'def longest_unique(s):\n    seen, left, best = {}, 0, 0\n    for right, ch in enumerate(s):\n        if ch in seen and seen[ch] >= left:\n            left = seen[ch] + 1          # shrink past the repeat\n        seen[ch] = right\n        best = max(best, right - left + 1)\n    return best'),
      ('Two Pointers (opposite ends)', '3Sum', E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out'),
      ('Binary Search (on the answer)', 'Koko eating bananas', E'def min_speed(piles, hours):\n    lo, hi = 1, max(piles)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower\n            hi = mid\n        else:\n            lo = mid + 1\n    return lo'),
      ('Tree BFS (level-order)', 'Level by level', E'from collections import deque\n\ndef level_order(root):\n    if not root:\n        return []\n    out, queue = [], deque([root])\n    while queue:\n        level = []\n        for _ in range(len(queue)):      # snapshot the level size\n            node = queue.popleft()\n            level.append(node.val)\n            if node.left:\n                queue.append(node.left)\n            if node.right:\n                queue.append(node.right)\n        out.append(level)\n    return out'),
      ('Intervals (sort, then sweep)', 'Merge intervals', E'def merge(intervals):\n    intervals.sort(key=lambda iv: iv[0])\n    out = []\n    for start, end in intervals:\n        if out and start <= out[-1][1]:      # overlaps the last one\n            out[-1][1] = max(out[-1][1], end)\n        else:\n            out.append([start, end])\n    return out'),
      ('Monotonic Stack', 'Daily temperatures', E'def daily_temperatures(temps):\n    out = [0] * len(temps)\n    stack = []                           # indices, temperatures decreasing\n    for i, t in enumerate(temps):\n        while stack and temps[stack[-1]] < t:\n            j = stack.pop()\n            out[j] = i - j               # days until a warmer one\n        stack.append(i)\n    return out'),
      ('Fast and Slow Pointers', 'Linked list cycle', E'def has_cycle(head):\n    slow = fast = head\n    while fast and fast.next:\n        slow = slow.next\n        fast = fast.next.next\n        if slow is fast:\n            return True\n    return False'),
      ('Top K with a Heap', 'Kth largest element', E'import heapq\n\ndef kth_largest(nums, k):\n    heap = []                            # min-heap holding the k largest so far\n    for x in nums:\n        heapq.heappush(heap, x)\n        if len(heap) > k:\n            heapq.heappop(heap)\n    return heap[0]'),
      ('DFS on a Tree or Grid', 'Number of islands', E'def num_islands(grid):\n    rows, cols = len(grid), len(grid[0])\n\n    def sink(r, c):\n        if not (0 <= r < rows and 0 <= c < cols) or grid[r][c] != ''1'':\n            return\n        grid[r][c] = ''0''                 # mark visited on discovery\n        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n            sink(r + dr, c + dc)\n\n    count = 0\n    for r in range(rows):\n        for c in range(cols):\n            if grid[r][c] == ''1'':\n                count += 1\n                sink(r, c)\n    return count'),
      ('Backtracking (choose, explore, undo)', 'Subsets', E'def subsets(nums):\n    out, path = [], []\n\n    def go(i):\n        if i == len(nums):\n            out.append(path[:])          # copy, the path keeps changing\n            return\n        path.append(nums[i])             # choose\n        go(i + 1)\n        path.pop()                       # undo\n        go(i + 1)                        # skip\n\n    go(0)\n    return out'),
      ('1-D DP (two states)', 'House Robber', E'def rob(nums):\n    take, skip = 0, 0                    # best with / without the previous house\n    for x in nums:\n        take, skip = skip + x, max(take, skip)\n    return max(take, skip)')
  ) as v (template, title, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns (generated)
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Sorted input hints at two pointers or binary search', 'Choosing a technique', 'If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.', 'Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.', '3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.', 'Sorting destroys original indices (Two Sum asks for indices): use a hash map there.'),
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window', 'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.', 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.', 'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).', 'Updating in the wrong place gives answers that are off by one element and pass the samples.'),
    (uid, 'Binary search on the answer', 'Binary search', 'If you can write `feasible(x)` that is monotonic in x, binary search the smallest (or largest) x that works.', 'The search space is the answer range, not the input array.', 'Koko Eating Bananas: feasible(speed) = total hours <= h.', 'A non-monotonic check silently returns a wrong answer; test it on both ends first.'),
    (uid, 'Monotonic stack: pop while the new value beats the top', 'Stack', 'Keep a stack of candidates in sorted order; each new element pops everything it dominates and resolves them.', 'Each index is pushed and popped once, so the whole scan is O(n) even though there is a loop inside the loop.', 'Daily Temperatures: store indices, pop while today is warmer, answer = today - popped index.', 'Store indices, not values, whenever the answer needs a distance.'),
    (uid, 'Matrix or graph traversal: mark visited when you push', 'Graphs', 'Mark a cell visited when it is added to the stack or queue, not when it is popped.', 'Otherwise the same cell is queued many times and BFS becomes exponential in the worst case.', 'Number of Islands: overwrite the cell with a sentinel as soon as it is discovered.', 'Mutating the input is fine in interviews if you say so; otherwise keep a `seen` set.'),
    (uid, 'Two states beat a full table in 1-D DP', '1-D DP', 'If dp[i] only needs dp[i-1] and dp[i-2], keep two variables instead of an array.', 'Space drops from O(n) to O(1) and the recurrence stays readable.', 'House Robber, Climbing Stairs.', 'Write the array version first; compress only once it passes.'),
    (uid, 'Overlap questions start with a sort by start time', 'Choosing a technique', 'For anything about overlapping ranges, sort by start first; then one sweep comparing each start with the previous end is enough.', 'Once sorted, overlaps can only happen between neighbours, so no pair needs to be compared twice.', 'Merge Intervals, Meeting Rooms.', 'Sorting by end time is a different (greedy) problem: check what the question maximises.'),
    (uid, 'Slow and fast pointers find what a set would remember', 'Linked list', 'When you would store visited nodes to detect a repeat, move two pointers at different speeds instead.', 'If there is a cycle the fast pointer laps the slow one, so no memory is needed.', 'Linked List Cycle, and the middle of a list in one pass.', 'Guard `fast.next` before `fast.next.next`, or the last node raises.'),
    (uid, 'Top K: keep a heap of size k, not a sorted copy', 'Heap', 'When only the best k matter, keep a min-heap of size k and evict the smallest when it grows past k.', 'Each push or pop costs O(log k), so n items cost O(n log k) instead of sorting all of them.', 'Kth Largest Element in an Array: the heap root is the answer.', 'A min-heap keeps the k LARGEST; reaching for a max-heap here is the usual mistake.'),
    (uid, 'Backtracking: the path is shared, so copy it when you record', 'Backtracking', 'Choose, recurse, undo. Record `path[:]`, never `path`.', 'The same list is mutated through the whole search; storing a reference stores the final, empty state.', 'Subsets, Permutations, Combination Sum.', 'Forgetting to undo the choice makes later branches inherit it.');

  -- Links (generated): resolved by name; the trigger normalises the order of each pair
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
      ('template', 'Sliding Window (variable size)', 'topic', 'Sliding Window'),
      ('problem', 'Longest Substring Without Repeating Characters', 'template', 'Sliding Window (variable size)'),
      ('problem', 'Longest Repeating Character Replacement', 'template', 'Sliding Window (variable size)'),
      ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
      ('problem', '3Sum', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Container With Most Water', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Two Sum II - Input Array Is Sorted', 'template', 'Two Pointers (opposite ends)'),
      ('template', 'Binary Search (on the answer)', 'topic', 'Binary Search'),
      ('problem', 'Binary Search', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Koko Eating Bananas', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Search a 2D Matrix', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Find Minimum in Rotated Sorted Array', 'template', 'Binary Search (on the answer)'),
      ('template', 'Tree BFS (level-order)', 'topic', 'Trees'),
      ('problem', 'Binary Tree Level Order Traversal', 'template', 'Tree BFS (level-order)'),
      ('problem', 'Number of Islands', 'template', 'Tree BFS (level-order)'),
      ('template', 'Intervals (sort, then sweep)', 'topic', 'Intervals'),
      ('problem', 'Merge Intervals', 'template', 'Intervals (sort, then sweep)'),
      ('template', 'Monotonic Stack', 'topic', 'Stack'),
      ('problem', 'Daily Temperatures', 'template', 'Monotonic Stack'),
      ('template', 'Fast and Slow Pointers', 'topic', 'Linked List'),
      ('problem', 'Linked List Cycle', 'template', 'Fast and Slow Pointers'),
      ('problem', 'Remove Nth Node From End of List', 'template', 'Fast and Slow Pointers'),
      ('template', 'Top K with a Heap', 'topic', 'Heap / Prio Queue'),
      ('problem', 'Kth Largest Element in an Array', 'template', 'Top K with a Heap'),
      ('problem', 'K Closest Points to Origin', 'template', 'Top K with a Heap'),
      ('problem', 'Top K Frequent Elements', 'template', 'Top K with a Heap'),
      ('template', 'DFS on a Tree or Grid', 'topic', 'Graphs'),
      ('problem', 'Number of Islands', 'template', 'DFS on a Tree or Grid'),
      ('problem', 'Max Area of Island', 'template', 'DFS on a Tree or Grid'),
      ('problem', 'Maximum Depth of Binary Tree', 'template', 'DFS on a Tree or Grid'),
      ('problem', 'Invert Binary Tree', 'template', 'DFS on a Tree or Grid'),
      ('template', 'Backtracking (choose, explore, undo)', 'topic', 'Backtracking'),
      ('problem', 'Subsets', 'template', 'Backtracking (choose, explore, undo)'),
      ('problem', 'Combination Sum', 'template', 'Backtracking (choose, explore, undo)'),
      ('problem', 'Permutations', 'template', 'Backtracking (choose, explore, undo)'),
      ('template', '1-D DP (two states)', 'topic', '1-D DP'),
      ('problem', 'House Robber', 'template', '1-D DP (two states)'),
      ('problem', 'Climbing Stairs', 'template', '1-D DP (two states)'),
      ('problem', 'Coin Change', 'template', '1-D DP (two states)'),
      ('problem', 'Longest Increasing Subsequence', 'template', '1-D DP (two states)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'topic', 'Two Pointers'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Two Pointers (opposite ends)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', '3Sum'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', 'Two Sum II - Input Array Is Sorted'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'template', 'Sliding Window (variable size)'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Longest Substring Without Repeating Characters'),
      ('pattern', 'Binary search on the answer', 'topic', 'Binary Search'),
      ('pattern', 'Binary search on the answer', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Binary search on the answer', 'problem', 'Koko Eating Bananas'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'topic', 'Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'template', 'Monotonic Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'problem', 'Daily Temperatures'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'topic', 'Graphs'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'template', 'DFS on a Tree or Grid'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'template', 'Tree BFS (level-order)'),
      ('pattern', 'Matrix or graph traversal: mark visited when you push', 'problem', 'Number of Islands'),
      ('pattern', 'Two states beat a full table in 1-D DP', 'topic', '1-D DP'),
      ('pattern', 'Two states beat a full table in 1-D DP', 'template', '1-D DP (two states)'),
      ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'House Robber'),
      ('pattern', 'Two states beat a full table in 1-D DP', 'problem', 'Climbing Stairs'),
      ('pattern', 'Overlap questions start with a sort by start time', 'topic', 'Intervals'),
      ('pattern', 'Overlap questions start with a sort by start time', 'template', 'Intervals (sort, then sweep)'),
      ('pattern', 'Overlap questions start with a sort by start time', 'problem', 'Merge Intervals'),
      ('pattern', 'Slow and fast pointers find what a set would remember', 'topic', 'Linked List'),
      ('pattern', 'Slow and fast pointers find what a set would remember', 'template', 'Fast and Slow Pointers'),
      ('pattern', 'Slow and fast pointers find what a set would remember', 'problem', 'Linked List Cycle'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'topic', 'Heap / Prio Queue'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'template', 'Top K with a Heap'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'problem', 'Kth Largest Element in an Array'),
      ('pattern', 'Top K: keep a heap of size k, not a sorted copy', 'problem', 'Top K Frequent Elements'),
      ('pattern', 'Backtracking: the path is shared, so copy it when you record', 'topic', 'Backtracking'),
      ('pattern', 'Backtracking: the path is shared, so copy it when you record', 'template', 'Backtracking (choose, explore, undo)'),
      ('pattern', 'Backtracking: the path is shared, so copy it when you record', 'problem', 'Subsets'),
      ('pattern', 'Backtracking: the path is shared, so copy it when you record', 'problem', 'Permutations'),
      ('problem', 'Two Sum', 'template', 'Hash Map'),
      ('problem', 'Group Anagrams', 'template', 'Hash Map'),
      ('problem', 'Contains Duplicate', 'template', 'Hash Map'),
      ('problem', 'Valid Anagram', 'template', 'Hash Map'),
      ('problem', 'Top K Frequent Elements', 'template', 'Hash Map'),
      ('problem', 'Longest Consecutive Sequence', 'template', 'Hash Map')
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
end
$persona$;
-- END GENERATED lulu@leetlog.test (pnpm seed:generate; do not edit by hand)

-- BEGIN GENERATED larry@leetlog.test (pnpm seed:generate; do not edit by hand)
do $persona$
declare
  uid uuid := 'd0000000-0000-4000-8000-000000000005';
begin
  if coalesce(current_setting('leetlog.only_persona', true), '') not in ('', 'larry@leetlog.test') then
    return;
  end if;

  -- Problems (generated)
  insert into public.problems
    (user_id, name, leetcode_number, url, difficulty, topic_id, created_at, updated_at)
  select uid, v.name, v.num, v.url, v.diff::public.difficulty, t.id,
         (current_date - v.created)::timestamptz + interval '12 hours',
         (current_date - v.created)::timestamptz + interval '12 hours'
  from (values
      ('Contains Duplicate', 217, 'https://leetcode.com/problems/contains-duplicate/', 'Easy', 'Arrays & Hashing', 230),
      ('Valid Anagram', 242, 'https://leetcode.com/problems/valid-anagram/', 'Easy', 'Arrays & Hashing', 230),
      ('Two Sum', 1, 'https://leetcode.com/problems/two-sum/', 'Easy', 'Arrays & Hashing', 227),
      ('Group Anagrams', 49, 'https://leetcode.com/problems/group-anagrams/', 'Medium', 'Arrays & Hashing', 223),
      ('Top K Frequent Elements', 347, 'https://leetcode.com/problems/top-k-frequent-elements/', 'Medium', 'Arrays & Hashing', 220),
      ('Valid Palindrome', 125, 'https://leetcode.com/problems/valid-palindrome/', 'Easy', 'Two Pointers', 216),
      ('Two Sum II - Input Array Is Sorted', 167, 'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/', 'Medium', 'Two Pointers', 215),
      ('3Sum', 15, 'https://leetcode.com/problems/3sum/', 'Medium', 'Two Pointers', 213),
      ('Container With Most Water', 11, 'https://leetcode.com/problems/container-with-most-water/', 'Medium', 'Two Pointers', 210),
      ('Best Time to Buy and Sell Stock', 121, 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/', 'Easy', 'Sliding Window', 207),
      ('Longest Substring Without Repeating Characters', 3, 'https://leetcode.com/problems/longest-substring-without-repeating-characters/', 'Medium', 'Sliding Window', 192),
      ('Valid Parentheses', 20, 'https://leetcode.com/problems/valid-parentheses/', 'Easy', 'Stack', 183),
      ('Min Stack', 155, 'https://leetcode.com/problems/min-stack/', 'Medium', 'Stack', 179),
      ('Daily Temperatures', 739, 'https://leetcode.com/problems/daily-temperatures/', 'Medium', 'Stack', 178),
      ('Binary Search', 704, 'https://leetcode.com/problems/binary-search/', 'Easy', 'Binary Search', 170),
      ('Koko Eating Bananas', 875, 'https://leetcode.com/problems/koko-eating-bananas/', 'Medium', 'Binary Search', 148),
      ('Search a 2D Matrix', 74, 'https://leetcode.com/problems/search-a-2d-matrix/', 'Medium', 'Binary Search', 148),
      ('Reverse Linked List', 206, 'https://leetcode.com/problems/reverse-linked-list/', 'Easy', 'Linked List', 146),
      ('Linked List Cycle', 141, 'https://leetcode.com/problems/linked-list-cycle/', 'Easy', 'Linked List', 136),
      ('Invert Binary Tree', 226, 'https://leetcode.com/problems/invert-binary-tree/', 'Easy', 'Trees', 125),
      ('Merge Two Sorted Lists', 21, 'https://leetcode.com/problems/merge-two-sorted-lists/', 'Easy', 'Linked List', 125),
      ('Maximum Depth of Binary Tree', 104, 'https://leetcode.com/problems/maximum-depth-of-binary-tree/', 'Easy', 'Trees', 118),
      ('Binary Tree Level Order Traversal', 102, 'https://leetcode.com/problems/binary-tree-level-order-traversal/', 'Medium', 'Trees', 108),
      ('Binary Tree Right Side View', 199, 'https://leetcode.com/problems/binary-tree-right-side-view/', 'Medium', 'Trees', 107),
      ('Validate Binary Search Tree', 98, 'https://leetcode.com/problems/validate-binary-search-tree/', 'Medium', 'Trees', 107),
      ('Kth Largest Element in an Array', 215, 'https://leetcode.com/problems/kth-largest-element-in-an-array/', 'Medium', 'Heap / Prio Queue', 103),
      ('Subsets', 78, 'https://leetcode.com/problems/subsets/', 'Medium', 'Backtracking', 95),
      ('Number of Islands', 200, 'https://leetcode.com/problems/number-of-islands/', 'Medium', 'Graphs', 91),
      ('Parse nested JSON paths', null::int, null::text, 'Medium', 'Recursion', 91),
      ('Course Schedule', 207, 'https://leetcode.com/problems/course-schedule/', 'Medium', 'Graphs', 83),
      ('Minimum Window Substring', 76, 'https://leetcode.com/problems/minimum-window-substring/', 'Hard', 'Sliding Window', 81)
  ) as v (name, num, url, diff, topic, created)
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

  -- Submissions (generated): problem, days ago, seconds after midnight, seconds until the day's last submit,
  -- LeetCode id, verdict, language, code, runtime ms, memory KB, "beats %" for both, tests passed/total,
  -- failing input, output, expected, error. Never in the future: a day whose last submit is not yet
  -- two minutes past moves back as a whole, order and gaps kept.
  insert into public.submissions
    (user_id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb,
     runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output,
     expected_output, error_message, created_at)
  select uid, a.id, t.at, 'leetcode',
         v.ext, v.status, v.lang, v.code, v.runtime, v.memory, v.runtime_pct, v.memory_pct,
         v.passed, v.total, v.input, v.output, v.expected, v.error, t.at
  from (values
      ('Koko Eating Bananas', 95, 39821, 1812, '1755438031', 'time_limit_exceeded', 'python3', E'class Solution:\n    def minEatingSpeed(self, piles: List[int], h: int) -> int:\n        speed = 1\n        while sum(math.ceil(pile / speed) for pile in piles) > h:\n            speed += 1\n        return speed', null::int, null::int, null::numeric, null::numeric, 115, 126, E'[1000000000]\n2', null::text, null::text, null::text),
      ('Koko Eating Bananas', 95, 40142, 1491, '1755441565', 'wrong_answer', 'python3', E'class Solution:\n    def minEatingSpeed(self, piles: List[int], h: int) -> int:\n        low, high = 1, max(piles)\n        while low < high:\n            speed = (low + high) // 2\n            hours = sum(pile // speed for pile in piles)\n            if hours <= h:\n                high = speed\n            else:\n                low = speed + 1\n        return low', null::int, null::int, null::numeric, null::numeric, 0, 126, E'[3,6,7,11]\n8', E'3', E'4', null::text),
      ('Koko Eating Bananas', 95, 40432, 1201, '1755444758', 'accepted', 'python3', E'class Solution:\n    def minEatingSpeed(self, piles: List[int], h: int) -> int:\n        low, high = 1, max(piles)\n        while low < high:\n            speed = (low + high) // 2\n            hours = sum((pile + speed - 1) // speed for pile in piles)\n            if hours <= h:\n                high = speed\n            else:\n                low = speed + 1\n        return low', 282, 18990, 41.56, 69.46, 126, 126, null::text, null::text, null::text, null::text),
      ('Maximum Depth of Binary Tree', 95, 41633, 0, '1755457965', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def maxDepth(self, root: Optional[TreeNode]) -> int:\n        if not root:\n            return 0\n        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))', 5, 18903, 48.43, 65.21, 39, 39, null::text, null::text, null::text, null::text),
      ('Number of Islands', 91, 71129, 770, '1759782424', 'runtime_error', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', null::int, null::int, null::numeric, null::numeric, 0, 49, E'[["1","1","1","1","0"],["1","1","0","1","0"],["1","1","0","0","0"],["0","0","0","0","0"]]', null::text, null::text, E'RecursionError: maximum recursion depth exceeded\n    if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\nLine 6 in sink (Solution.py)\n    sink(r + 1, c)\nLine 8 in sink (Solution.py)\n    sink(r - 1, c)\nLine 9 in sink (Solution.py)\n  [Previous line repeated 995 more times]\n    sink(r, c)\nLine 18 in numIslands (Solution.py)'),
      ('Number of Islands', 91, 71899, 0, '1759790890', 'accepted', 'python3', E'class Solution:\n    def numIslands(self, grid: List[List[str]]) -> int:\n        rows, cols = len(grid), len(grid[0])\n\n        def sink(r: int, c: int) -> None:\n            if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":\n                return\n            grid[r][c] = "0"\n            sink(r + 1, c)\n            sink(r - 1, c)\n            sink(r, c + 1)\n            sink(r, c - 1)\n\n        islands = 0\n        for r in range(rows):\n            for c in range(cols):\n                if grid[r][c] == "1":\n                    islands += 1\n                    sink(r, c)\n        return islands', 237, 19723, 43.48, 40.85, 49, 49, null::text, null::text, null::text, null::text),
      ('Binary Tree Level Order Traversal', 83, 43442, 2750, '1767477870', 'runtime_error', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:\n        levels = []\n        queue = deque([root])\n        while queue:\n            level = []\n            for _ in range(len(queue)):\n                node = queue.popleft()\n                level.append(node.val)\n                if node.left:\n                    queue.append(node.left)\n                if node.right:\n                    queue.append(node.right)\n            levels.append(level)\n        return levels', null::int, null::int, null::numeric, null::numeric, 2, 35, E'[]', null::text, null::text, E'AttributeError: ''NoneType'' object has no attribute ''val''\n    level.append(node.val)\n                 ^^^^^^^^\nLine 15 in levelOrder (Solution.py)\n    ret = Solution().levelOrder(param_1)\n          ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\nLine 50 in _driver (Solution.py)\n    _driver()\nLine 61 in <module> (Solution.py)'),
      ('Binary Tree Level Order Traversal', 83, 43813, 2379, '1767481943', 'accepted', 'python3', E'# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\nclass Solution:\n    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:\n        if not root:\n            return []\n        levels = []\n        queue = deque([root])\n        while queue:\n            level = []\n            for _ in range(len(queue)):\n                node = queue.popleft()\n                level.append(node.val)\n                if node.left:\n                    queue.append(node.left)\n                if node.right:\n                    queue.append(node.right)\n            levels.append(level)\n        return levels', 3, 18304, 40.99, 48.56, 35, 35, null::text, null::text, null::text, null::text),
      ('Course Schedule', 83, 45381, 811, '1767499197', 'wrong_answer', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = defaultdict(list)\n        for course, pre in prerequisites:\n            graph[course].append(pre)\n        visited = set()\n\n        def dfs(course: int) -> bool:\n            if course in visited:\n                return True\n            visited.add(course)\n            return all(dfs(pre) for pre in graph[course])\n\n        return all(dfs(c) for c in range(numCourses))', null::int, null::int, null::numeric, null::numeric, 1, 54, E'2\n[[1,0],[0,1]]', E'true', E'false', null::text),
      ('Course Schedule', 83, 46192, 0, '1767508113', 'accepted', 'python3', E'class Solution:\n    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:\n        graph = [[] for _ in range(numCourses)]\n        indegree = [0] * numCourses\n        for course, pre in prerequisites:\n            graph[pre].append(course)\n            indegree[course] += 1\n\n        queue = deque(c for c in range(numCourses) if indegree[c] == 0)\n        taken = 0\n        while queue:\n            course = queue.popleft()\n            taken += 1\n            for nxt in graph[course]:\n                indegree[nxt] -= 1\n                if indegree[nxt] == 0:\n                    queue.append(nxt)\n        return taken == numCourses', 5, 18681, 87.14, 65.42, 54, 54, null::text, null::text, null::text, null::text),
      ('Subsets', 81, 75782, 0, '1769833605', 'accepted', 'python3', E'class Solution:\n    def subsets(self, nums: List[int]) -> List[List[int]]:\n        result = [[]]\n        for x in nums:\n            result += [subset + [x] for subset in result]\n        return result', 3, 17919, 21.91, 40.19, 10, 10, null::text, null::text, null::text, null::text)
  ) as v (name, ago, at, lead, ext, status, lang, code, runtime, memory, runtime_pct, memory_pct,
          passed, total, input, output, expected, error)
  cross join lateral (
    select least((current_date - v.ago)::timestamptz + make_interval(secs => v.at),
               now() - make_interval(secs => v.lead + 120)) as at
  ) t
  join public.problems p on p.user_id = uid and p.name = v.name
  join public.attempts a
    on a.user_id = uid and a.problem_id = p.id and a.attempted_on = current_date - v.ago;

  -- Templates (generated)
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  select uid, v.name, t.id, v.signals, v.ds, v.time, v.space, v.variations, v.pitfalls
  from (values
      ('Sliding Window (variable size)', 'Sliding Window', E'- "longest / shortest subarray or substring such that …"\n- A contiguous range with a constraint that can be checked incrementally\n- Array or string, all-positive numbers', E'- Two indices `left`, `right`\n- Hash map or counter for what is inside the window', 'O(n): each index moves right at most once.', 'O(k) for the window contents.', E'- Fixed size: shrink exactly when the window is longer than k\n- "At most K distinct": shrink while distinct > K\n- Minimum window: shrink while valid, record the best', E'- Update the answer **after** shrinking (longest) or **while valid** (shortest)\n- Negative numbers break the monotonic shrink logic'),
      ('Two Pointers (opposite ends)', 'Two Pointers', E'- Sorted array, pair or triple with a target\n- "Palindrome", "container", "squares of a sorted array"\n- In-place compaction', E'- Array or string, two indices', 'O(n) after an optional O(n log n) sort.', 'O(1) extra.', E'- Same direction (slow/fast) for dedupe and partitions\n- Fix one element, run two pointers on the rest (3Sum)', E'- Skip duplicates after using a value\n- Decide which pointer moves from a proof, not a guess'),
      ('Binary Search (on the answer)', 'Binary Search', E'- "Minimum X such that …" with a monotonic yes/no check\n- Sorted or rotated sorted input\n- n up to 10^9 or "minimise the maximum"', E'- Integers `lo`, `hi`; a feasibility function', 'O(log range × cost of the check).', 'O(1).', E'- Classic index search in a sorted array\n- Rotated array: compare mid with the right end\n- Search a 2D matrix as one flattened list', E'- Off-by-one in `lo`/`hi` updates: pick a loop invariant first\n- `mid = lo + (hi - lo) // 2` is safe in other languages'),
      ('Monotonic Stack', 'Stack', E'- "Next greater / warmer / smaller element"\n- For each element, the nearest element on one side that beats it\n- Histogram and skyline style questions', E'- A list used as a stack, holding indices', 'O(n): every index is pushed and popped once.', 'O(n) for the stack.', E'- Decreasing stack for next greater; increasing for next smaller\n- Sentinel at the end to flush the stack (Largest Rectangle in Histogram)', E'- Store indices, not values, whenever the answer needs a distance\n- Decide whether equal values pop or stay')
  ) as v (name, topic, signals, ds, time, space, variations, pitfalls)
  join public.topics t on t.user_id = uid and t.name = v.topic;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  select uid, tpl.id, v.title, 'python', v.code, 0
  from (values
      ('Sliding Window (variable size)', 'Longest substring without repeating characters', E'def longest_unique(s):\n    seen, left, best = {}, 0, 0\n    for right, ch in enumerate(s):\n        if ch in seen and seen[ch] >= left:\n            left = seen[ch] + 1          # shrink past the repeat\n        seen[ch] = right\n        best = max(best, right - left + 1)\n    return best'),
      ('Two Pointers (opposite ends)', '3Sum', E'def three_sum(nums):\n    nums.sort()\n    out = []\n    for i, a in enumerate(nums):\n        if i and a == nums[i - 1]:\n            continue                     # skip duplicate anchors\n        lo, hi = i + 1, len(nums) - 1\n        while lo < hi:\n            total = a + nums[lo] + nums[hi]\n            if total < 0:\n                lo += 1\n            elif total > 0:\n                hi -= 1\n            else:\n                out.append([a, nums[lo], nums[hi]])\n                lo += 1\n                while lo < hi and nums[lo] == nums[lo - 1]:\n                    lo += 1\n    return out'),
      ('Binary Search (on the answer)', 'Koko eating bananas', E'def min_speed(piles, hours):\n    lo, hi = 1, max(piles)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if sum(-(-p // mid) for p in piles) <= hours:   # feasible: try slower\n            hi = mid\n        else:\n            lo = mid + 1\n    return lo'),
      ('Monotonic Stack', 'Daily temperatures', E'def daily_temperatures(temps):\n    out = [0] * len(temps)\n    stack = []                           # indices, temperatures decreasing\n    for i, t in enumerate(temps):\n        while stack and temps[stack[-1]] < t:\n            j = stack.pop()\n            out[j] = i - j               # days until a warmer one\n        stack.append(i)\n    return out')
  ) as v (template, title, code)
  join public.templates tpl on tpl.user_id = uid and tpl.name = v.template;

  -- Patterns (generated)
  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values
    (uid, 'Sorted input hints at two pointers or binary search', 'Choosing a technique', 'If the input is sorted (or sorting does not hurt), reach for two pointers or binary search before a hash map.', 'Order gives you a monotonic decision: moving a pointer or halving the range provably never skips the answer.', '3Sum: sort once, anchor one value, converge two pointers. Search a 2D matrix: binary search on the flattened index.', 'Sorting destroys original indices (Two Sum asks for indices): use a hash map there.'),
    (uid, 'Longest vs shortest window: where the update goes', 'Sliding window', 'Longest valid window: update the answer after the shrink loop. Shortest valid window: update inside the loop, while valid.', 'For "longest" the window is valid after shrinking; for "shortest" it is only valid until you shrink one step too far.', 'Longest Substring Without Repeating Characters (update after) vs Minimum Window Substring (update while valid).', 'Updating in the wrong place gives answers that are off by one element and pass the samples.'),
    (uid, 'Binary search on the answer', 'Binary search', 'If you can write `feasible(x)` that is monotonic in x, binary search the smallest (or largest) x that works.', 'The search space is the answer range, not the input array.', 'Koko Eating Bananas: feasible(speed) = total hours <= h.', 'A non-monotonic check silently returns a wrong answer; test it on both ends first.'),
    (uid, 'Monotonic stack: pop while the new value beats the top', 'Stack', 'Keep a stack of candidates in sorted order; each new element pops everything it dominates and resolves them.', 'Each index is pushed and popped once, so the whole scan is O(n) even though there is a loop inside the loop.', 'Daily Temperatures: store indices, pop while today is warmer, answer = today - popped index.', 'Store indices, not values, whenever the answer needs a distance.');

  -- Links (generated): resolved by name; the trigger normalises the order of each pair
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  select uid, a.k, a.id, b.k, b.id
  from (values
      ('template', 'Sliding Window (variable size)', 'topic', 'Sliding Window'),
      ('problem', 'Longest Substring Without Repeating Characters', 'template', 'Sliding Window (variable size)'),
      ('problem', 'Minimum Window Substring', 'template', 'Sliding Window (variable size)'),
      ('template', 'Two Pointers (opposite ends)', 'topic', 'Two Pointers'),
      ('problem', '3Sum', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Valid Palindrome', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Container With Most Water', 'template', 'Two Pointers (opposite ends)'),
      ('problem', 'Two Sum II - Input Array Is Sorted', 'template', 'Two Pointers (opposite ends)'),
      ('template', 'Binary Search (on the answer)', 'topic', 'Binary Search'),
      ('problem', 'Binary Search', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Koko Eating Bananas', 'template', 'Binary Search (on the answer)'),
      ('problem', 'Search a 2D Matrix', 'template', 'Binary Search (on the answer)'),
      ('template', 'Monotonic Stack', 'topic', 'Stack'),
      ('problem', 'Daily Temperatures', 'template', 'Monotonic Stack'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'topic', 'Two Pointers'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Two Pointers (opposite ends)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', '3Sum'),
      ('pattern', 'Sorted input hints at two pointers or binary search', 'problem', 'Two Sum II - Input Array Is Sorted'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'topic', 'Sliding Window'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'template', 'Sliding Window (variable size)'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Minimum Window Substring'),
      ('pattern', 'Longest vs shortest window: where the update goes', 'problem', 'Longest Substring Without Repeating Characters'),
      ('pattern', 'Binary search on the answer', 'topic', 'Binary Search'),
      ('pattern', 'Binary search on the answer', 'template', 'Binary Search (on the answer)'),
      ('pattern', 'Binary search on the answer', 'problem', 'Koko Eating Bananas'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'topic', 'Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'template', 'Monotonic Stack'),
      ('pattern', 'Monotonic stack: pop while the new value beats the top', 'problem', 'Daily Temperatures'),
      ('problem', 'Two Sum', 'template', 'Hash Map'),
      ('problem', 'Group Anagrams', 'template', 'Hash Map'),
      ('problem', 'Contains Duplicate', 'template', 'Hash Map'),
      ('problem', 'Valid Anagram', 'template', 'Hash Map'),
      ('problem', 'Top K Frequent Elements', 'template', 'Hash Map')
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
end
$persona$;
-- END GENERATED larry@leetlog.test (pnpm seed:generate; do not edit by hand)
