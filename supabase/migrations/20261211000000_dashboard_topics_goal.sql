-- Dashboard fixes (round 3).
--
-- 1. The NeetCode 150 goal no longer depends on the user owning the catalog rows
--    (`catalog_position` is only set by the owner's `pnpm seed:neetcode`, so every
--    new user silently fell back to "your logged problems"). It is now the fixed
--    NeetCode 150 list, matched by LeetCode number; the app supplies the totals.
--    Keep `neetcode150_numbers()` in sync with src/lib/knowledge/neetcode150.ts
--    (src/lib/settings/goal.test.ts checks it).
-- 2. Backfill the 19 default topics for users with none, or only default-named
--    ones (partial). Users with any custom or renamed topic are left alone; names
--    already present are never duplicated (unique (user_id, name)).
-- Additive and idempotent. dashboard_stats is otherwise unchanged from
-- 20261204000000_heatmap_names.sql.

create or replace function public.neetcode150_numbers()
returns int[]
language sql immutable parallel safe set search_path = '' as $$
  select array[217, 242, 1, 49, 347, 271, 238, 36, 128, 125, 167, 15, 11, 42, 121, 3, 424, 567, 76, 239, 20, 155, 150, 22, 739, 853, 84, 704, 74, 875, 153, 33, 981, 4, 206, 21, 143, 19, 138, 2, 141, 287, 146, 23, 25, 226, 104, 543, 110, 100, 572, 235, 102, 199, 1448, 98, 230, 105, 124, 297, 208, 211, 212, 703, 1046, 973, 215, 621, 355, 295, 78, 39, 46, 90, 40, 79, 131, 17, 51, 200, 133, 695, 417, 130, 994, 286, 207, 210, 684, 323, 261, 127, 332, 1584, 743, 778, 269, 787, 70, 746, 198, 213, 5, 647, 91, 322, 152, 139, 300, 416, 62, 1143, 309, 518, 494, 97, 329, 115, 72, 312, 10, 53, 55, 45, 134, 846, 1899, 763, 678, 57, 56, 435, 252, 253, 1851, 48, 54, 73, 202, 66, 50, 43, 2013, 136, 191, 338, 190, 268, 371, 7]::int[]
$$;

-- Backfill topics.
do $$
declare
  target record;
begin
  for target in
    select u.id
    from auth.users u
    where not exists (
      select 1 from public.topics t
      where t.user_id = u.id
        and t.name not in (
          'Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Stack', 'Binary Search',
          'Linked List', 'Trees', 'Tries', 'Heap / Prio Queue', 'Backtracking', 'Graphs',
          'Advanced Graphs', '1-D DP', '2-D DP', 'Greedy', 'Intervals', 'Math & Geometry',
          'Bit Manipulation', 'Recursion')
    )
    and (select count(*) from public.topics t where t.user_id = u.id) < 19
  loop
    perform public.seed_topics_for_user(target.id);
  end loop;
end;
$$;

create or replace function public.dashboard_stats()
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with scope as (
    select coalesce((select progress_goal from public.profiles where user_id = (select auth.uid())),
                    'neetcode150') as wanted
  ),
  goal as (
    select case
      when wanted in ('neetcode150', 'leetcode') then wanted
      else 'logged'
    end as effective
    from scope
  ),
  best as (
    -- Best outcome per problem: clean (any "Yes") > assisted > unsolved.
    select p.id, p.topic_id, p.difficulty,
           bool_or(a.solved = 'Yes') as clean,
           bool_or(a.solved in ('With hints', 'With solutions')) as assisted,
           count(a.id) as attempt_count
    from public.problems p
    left join public.attempts a on a.problem_id = p.id
    where (select effective from goal) <> 'neetcode150'
      or p.catalog_position is not null
      or p.leetcode_number = any (public.neetcode150_numbers())
    group by p.id
  )
  select jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', day, 'count', count, 'names', names) order by day)
      from (
        select day,
               sum(attempts)::int as count,
               jsonb_agg(name order by first_at) filter (where rank <= 6) as names
        from (
          select a.attempted_on as day, p.id, p.name,
                 count(*) as attempts,
                 min(a.created_at) as first_at,
                 row_number() over (
                   partition by a.attempted_on order by min(a.created_at), p.id) as rank
          from public.attempts a join public.problems p on p.id = a.problem_id
          group by a.attempted_on, p.id, p.name
        ) per_problem
        group by day
      ) daily
    ), '[]'::jsonb),
    'solved', coalesce((
      select jsonb_agg(jsonb_build_object(
        'difficulty', difficulty, 'clean', clean, 'assisted', assisted, 'total', total))
      from (
        select difficulty,
               count(*) filter (where clean) as clean,
               count(*) filter (where not clean and assisted) as assisted,
               count(*) as total
        from best where difficulty is not null group by difficulty
      ) by_difficulty
    ), '[]'::jsonb),
    'topics', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'hue', t.hue, 'position', t.position,
        'clean', (select count(*) from best b where b.topic_id = t.id and b.clean),
        'assisted', (select count(*) from best b where b.topic_id = t.id and not b.clean and b.assisted),
        'total', (select count(*) from best b where b.topic_id = t.id)
      ) order by t.position)
      from public.topics t
    ), '[]'::jsonb),
    'total_attempts', (select count(*) from public.attempts),
    'catalog', (select effective = 'neetcode150' from goal),
    'goal', (select effective from goal)
  )
$$;
