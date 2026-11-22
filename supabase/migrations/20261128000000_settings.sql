-- ---------------------------------------------------------------------------
-- Settings: Username, Progress goal and Avatar live on profiles.
-- Users still have no write grant on profiles: the app writes these columns
-- with the service role in Server Actions (see docs/adr/0002).
-- Additive and idempotent.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists username text
    check (username ~ '^[a-z0-9][a-z0-9_-]{1,29}$'),
  add column if not exists progress_goal text not null default 'neetcode150'
    check (progress_goal in ('neetcode150', 'logged', 'leetcode')),
  add column if not exists avatar_data text
    check (length(avatar_data) <= 140000),
  add column if not exists avatar_type text
    check (avatar_type in ('image/webp', 'image/jpeg', 'image/png')),
  add column if not exists avatar_updated_at timestamptz;

create unique index if not exists profiles_username_key on public.profiles (username);

-- The default Username: the email's local part, lowercased and URL-safe, with
-- a number appended while it is taken (keep in sync with
-- src/lib/settings/username.ts).
create or replace function public.derive_username(email text, exclude_user uuid default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  base := regexp_replace(lower(split_part(coalesce(email, ''), '@', 1)), '[^a-z0-9_-]+', '-', 'g');
  base := left(btrim(base, '-_'), 24);
  if length(base) < 2 then base := 'user'; end if;
  candidate := base;
  while exists (
    select 1 from public.profiles where username = candidate and user_id is distinct from exclude_user
  ) loop
    n := n + 1;
    candidate := base || n;
  end loop;
  return candidate;
end;
$$;
revoke execute on function public.derive_username(text, uuid) from public, anon, authenticated;

-- A trigger on profiles (not on the sign-up function) so it holds however the
-- profile row is created.
create or replace function public.set_default_username() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.username is null then
    new.username := public.derive_username(
      (select u.email from auth.users u where u.id = new.user_id), new.user_id);
  end if;
  return new;
end;
$$;
revoke execute on function public.set_default_username() from public, anon, authenticated;

drop trigger if exists profiles_default_username on public.profiles;
create trigger profiles_default_username before insert on public.profiles
  for each row execute function public.set_default_username();

-- Existing users get theirs.
do $$
declare
  row record;
begin
  for row in
    select p.user_id, u.email from public.profiles p
    join auth.users u on u.id = p.user_id
    where p.username is null
    order by p.created_at
  loop
    update public.profiles
    set username = public.derive_username(row.email, row.user_id)
    where user_id = row.user_id;
  end loop;
end;
$$;

-- Progress goal: progress counts against the viewer's goal. NeetCode 150 falls
-- back to the logged Problems when the catalog is not seeded; "leetcode" counts
-- the logged Problems here and the app measures it against all LeetCode
-- problems. `goal` in the result is the goal in effect.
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
      select jsonb_agg(jsonb_build_object('day', day, 'count', count, 'names', names) order by day)
      from (
        select a.attempted_on as day, count(*) as count, jsonb_agg(p.name order by a.created_at) as names
        from public.attempts a join public.problems p on p.id = a.problem_id
        group by a.attempted_on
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
