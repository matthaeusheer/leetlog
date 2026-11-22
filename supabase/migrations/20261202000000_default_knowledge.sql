-- ---------------------------------------------------------------------------
-- Default knowledge: every new user gets exactly one Template ("Hash Map",
-- with one code example) and one Pattern ("Hash Map"), linked to each other,
-- so Templates and Patterns never open blank. Created once, inside the sign-up
-- trigger (email, Google and admin-created users alike). Nothing recreates
-- them later, so they stay gone after the user deletes them (same rule as the
-- first-run sample Problem). Existing users are not touched. The demo reset
-- calls the same function, so the demo's Hash Map is the default one.
-- ---------------------------------------------------------------------------

create or replace function public.seed_default_knowledge_for_user(target_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  new_template uuid;
  new_pattern uuid;
begin
  insert into public.templates
    (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls)
  values (
    target_user,
    'Hash Map',
    (select id from public.topics where user_id = target_user and name = 'Arrays & Hashing'),
    E'- "Find a pair / complement / duplicate"\n- Counting how often something occurs\n- Grouping items by a canonical key\n- The brute force re-scans the input for every element',
    E'- `dict` / `collections.Counter` / `defaultdict(list)`\n- `set` when only membership matters',
    'O(n): one pass, O(1) per lookup on average.',
    'O(n) for the map.',
    E'- Complement lookup: store `value -> index`, ask for `target - x` (Two Sum)\n- Frequency count, then act on the counts (Top K Frequent Elements)\n- Group by key (Group Anagrams)\n- Prefix-sum map for "subarray with sum k"',
    E'- Insert **after** you look up, or an element pairs with itself\n- Lists are unhashable: use a tuple or a string as the key\n- Dict order is insertion order, not sorted'
  )
  returning id into new_template;

  insert into public.code_examples (user_id, template_id, title, language, code, position)
  values (
    target_user, new_template, 'Two Sum: complement lookup', 'python',
    E'def two_sum(nums, target):\n    seen = {}                        # value -> index\n    for i, x in enumerate(nums):\n        if target - x in seen:       # look up before inserting\n            return [seen[target - x], i]\n        seen[x] = i\n    return []',
    0
  );

  insert into public.patterns (user_id, title, section, rule, why, example, trap)
  values (
    target_user,
    'Trade space for time with a hash map',
    'Choosing a technique',
    'If the brute force re-scans the input to find "the other element", remember what you have seen in a hash map and look it up instead.',
    'A lookup is O(1) on average, so a nested loop (O(n^2)) collapses into a single pass (O(n)).',
    'Two Sum: store `value -> index`, then look up `target - x`. Group Anagrams: key = sorted letters.',
    'It costs O(n) memory. If the input is already sorted, two pointers does the same job in O(1) space.'
  )
  returning id into new_pattern;

  -- The links trigger normalises the order of each pair.
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  values (target_user, 'pattern', new_pattern, 'template', new_template);
end;
$$;
revoke execute on function public.seed_default_knowledge_for_user(uuid) from public, anon, authenticated;

-- Extends the sign-up trigger function (topics first: the Template needs one).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for_user(new.id);
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  perform public.seed_sample_problem_for_user(new.id);
  perform public.seed_default_knowledge_for_user(new.id);
  return new;
end;
$$;
