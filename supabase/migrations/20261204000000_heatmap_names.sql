-- Heatmap: `daily.names` carries at most 6 distinct Problem names per day, in the
-- order they were first attempted (the hover overlay shows 5, and "..." when a
-- 6th exists). `count` stays the number of Attempts, which drives the colour.
-- Everything else in dashboard_stats is unchanged from 20261128000000_settings.sql.
create or replace function public.dashboard_stats()
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with scope as (
    select
      coalesce((select progress_goal from public.profiles where user_id = (select auth.uid())),
               'neetcode150') as wanted,
      exists (select 1 from public.problems where catalog_position is not null) as seeded
  ),
  goal as (
    select case
      when wanted = 'neetcode150' and seeded then 'neetcode150'
      when wanted = 'leetcode' then 'leetcode'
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
    where (select effective from goal) <> 'neetcode150' or p.catalog_position is not null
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
