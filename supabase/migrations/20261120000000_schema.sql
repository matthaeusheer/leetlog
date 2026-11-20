-- LeetLog schema: topics, problems, attempts, templates, code examples, patterns,
-- a generic undirected `links` table, full-text search and dashboard RPCs.
-- Every table is owned by a user (`user_id default auth.uid()`) and guarded by RLS.

create extension if not exists pgcrypto with schema extensions;

create type public.difficulty as enum ('Easy', 'Medium', 'Hard');
create type public.solve_status as enum ('Yes', 'With hints', 'With solutions', 'No');
create type public.entity_kind as enum ('problem', 'template', 'pattern', 'topic');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Text normalised for the `simple` parser: punctuation becomes whitespace, so
-- `queue.popleft()` indexes `queue` and `popleft` (not one host-like token).
create function public.search_text(value text) returns text
language sql immutable parallel safe as $$
  select regexp_replace(coalesce(value, ''), '[^[:alnum:]]+', ' ', 'g')
$$;

-- Text for ts_headline: a zero-width space after . ( / [ makes the parser split
-- `deque.popleft()` into words (so the match is found) without changing what
-- the reader sees. The client strips U+200B before display.
create function public.headline_text(value text) returns text
language sql immutable parallel safe as $$
  select regexp_replace(coalesce(value, ''), '([.(/\[])', '\1' || chr(8203), 'g')
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.topics (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null,
  -- OKLCH hue angle (0–359); null = neutral. Lightness/chroma live in the
  -- design tokens, so a topic stores only where it sits on the color wheel.
  hue        int check (hue between 0 and 359),
  position   int  not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.problems (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null,
  leetcode_number int,
  url             text,
  topic_id        uuid references public.topics (id) on delete set null,
  difficulty      public.difficulty,
  solved_before   boolean,
  -- Part of the NeetCode 150 catalog (seed:neetcode); position in that list.
  catalog_position int,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple', public.search_text(name) || ' ' || coalesce(leetcode_number::text, ''))
  ) stored,
  unique (user_id, name)
);
create unique index problems_user_number_key on public.problems (user_id, leetcode_number)
  where leetcode_number is not null;

create table public.attempts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  problem_id     uuid not null references public.problems (id) on delete cascade,
  attempted_on   date not null default current_date,
  time_taken_min int check (time_taken_min is null or time_taken_min >= 0),
  redo_on        date,
  review_on      date,
  solved         public.solve_status,
  reflection     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  fts tsvector generated always as (to_tsvector('simple', public.search_text(reflection))) stored
);
create index attempts_problem_idx on public.attempts (problem_id, attempted_on desc);
create index attempts_user_date_idx on public.attempts (user_id, attempted_on);

create table public.templates (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null,
  slug             text generated always as (
    trim(both '-' from lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')))
  ) stored,
  topic_id         uuid references public.topics (id) on delete set null,
  signals          text,
  data_structures  text,
  time_complexity  text,
  space_complexity text,
  variations       text,
  pitfalls         text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple',
      public.search_text(name) || ' ' || public.search_text(signals) || ' ' ||
      public.search_text(data_structures) || ' ' || public.search_text(time_complexity) || ' ' ||
      public.search_text(space_complexity) || ' ' || public.search_text(variations) || ' ' ||
      public.search_text(pitfalls))
  ) stored,
  unique (user_id, name),
  unique (user_id, slug)
);

create table public.code_examples (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id uuid not null references public.templates (id) on delete cascade,
  title       text not null,
  language    text not null default 'python',
  code        text not null,
  position    int  not null default 0,
  created_at  timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple', public.search_text(title) || ' ' || public.search_text(code))
  ) stored
);
create index code_examples_template_idx on public.code_examples (template_id, position);

create table public.patterns (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title                text not null,
  -- Group heading from the import format ("Recursion design", "Python", ...).
  section              text,
  rule                 text not null,
  why                  text,
  example              text,
  trap                 text,
  next_review          date default (current_date + 1),
  review_interval_days int not null default 1,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('simple',
      public.search_text(title) || ' ' || public.search_text(rule) || ' ' ||
      public.search_text(why) || ' ' || public.search_text(example) || ' ' ||
      public.search_text(trap))
  ) stored,
  unique (user_id, title)
);

-- One undirected edge between any two entities. The pair is stored in
-- normalised order (a < b) so (x, y) and (y, x) collide on the unique key.
create table public.links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  a_kind     public.entity_kind not null,
  a_id       uuid not null,
  b_kind     public.entity_kind not null,
  b_id       uuid not null,
  created_at timestamptz not null default now(),
  -- Byte-wise ("C") ordering so normalisation never depends on the DB locale.
  check ((a_kind::text collate "C", a_id::text collate "C") < (b_kind::text collate "C", b_id::text collate "C")),
  unique (user_id, a_kind, a_id, b_kind, b_id)
);
create index links_a_idx on public.links (a_kind, a_id);
create index links_b_idx on public.links (b_kind, b_id);

create function public.normalize_link() returns trigger
language plpgsql as $$
declare
  tmp_kind public.entity_kind;
  tmp_id uuid;
begin
  if (new.a_kind::text collate "C", new.a_id::text collate "C")
     > (new.b_kind::text collate "C", new.b_id::text collate "C") then
    tmp_kind := new.a_kind; tmp_id := new.a_id;
    new.a_kind := new.b_kind; new.a_id := new.b_id;
    new.b_kind := tmp_kind; new.b_id := tmp_id;
  end if;
  return new;
end;
$$;
create trigger links_normalize before insert or update on public.links
  for each row execute function public.normalize_link();

-- Deleting an entity removes its links.
create function public.delete_entity_links() returns trigger
language plpgsql as $$
begin
  delete from public.links
  where (a_kind = tg_argv[0]::public.entity_kind and a_id = old.id)
     or (b_kind = tg_argv[0]::public.entity_kind and b_id = old.id);
  return old;
end;
$$;
create trigger problems_delete_links after delete on public.problems
  for each row execute function public.delete_entity_links('problem');
create trigger templates_delete_links after delete on public.templates
  for each row execute function public.delete_entity_links('template');
create trigger patterns_delete_links after delete on public.patterns
  for each row execute function public.delete_entity_links('pattern');
create trigger topics_delete_links after delete on public.topics
  for each row execute function public.delete_entity_links('topic');

create trigger problems_updated_at before update on public.problems
  for each row execute function public.set_updated_at();
create trigger attempts_updated_at before update on public.attempts
  for each row execute function public.set_updated_at();
create trigger templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();
create trigger patterns_updated_at before update on public.patterns
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Full-text search indexes
-- ---------------------------------------------------------------------------

create index problems_fts_idx on public.problems using gin (fts);
create index attempts_fts_idx on public.attempts using gin (fts);
create index templates_fts_idx on public.templates using gin (fts);
create index code_examples_fts_idx on public.code_examples using gin (fts);
create index patterns_fts_idx on public.patterns using gin (fts);

-- ---------------------------------------------------------------------------
-- Row-level security: every row belongs to exactly one user.
-- ---------------------------------------------------------------------------

do $$
declare
  table_name text;
begin
  foreach table_name in array array['topics','problems','attempts','templates','code_examples','patterns','links']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy "owner can do everything" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      table_name);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- New users get the 19 NeetCode topics, in sheet order.
-- ---------------------------------------------------------------------------

create function public.seed_topics_for_user(target_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.topics (user_id, name, hue, position)
  select target_user, seed.name, seed.hue, seed.position
  from (values
    -- Families sit together on the wheel (see src/lib/tints.ts).
    ('Arrays & Hashing', 25, 1),
    ('Two Pointers', 40, 2),
    ('Sliding Window', 55, 3),
    ('Stack', 70, 4),
    ('Binary Search', 95, 5),
    ('Linked List', 125, 6),
    ('Trees', 150, 7),
    ('Tries', 165, 8),
    ('Heap / Prio Queue', 180, 9),
    ('Backtracking', 215, 10),
    ('Graphs', 240, 11),
    ('Advanced Graphs', 255, 12),
    ('1-D DP', 280, 13),
    ('2-D DP', 295, 14),
    ('Greedy', 315, 15),
    ('Intervals', 330, 16),
    ('Math & Geometry', 350, 17),
    ('Bit Manipulation', 5, 18),
    ('Recursion', 200, 19)
  ) as seed (name, hue, position)
  on conflict (user_id, name) do nothing;
$$;
revoke execute on function public.seed_topics_for_user(uuid) from public, anon, authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for_user(new.id);
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Search: one RPC across all kinds. Prefix-matches every word.
-- Highlights are wrapped in ⟦ ⟧ for the client to render.
-- ---------------------------------------------------------------------------

create function public.to_prefix_query(q text) returns tsquery
language sql immutable as $$
  select case
    when trim(public.search_text(q)) = '' then null
    else to_tsquery('simple',
      array_to_string(
        array(select word || ':*' from unnest(regexp_split_to_array(lower(trim(public.search_text(q))), '\s+')) as word),
        ' & '))
  end
$$;

create function public.search(q text, max_results int default 8)
returns table (kind text, id uuid, parent_id uuid, title text, snippet text, rank real)
language sql stable security invoker set search_path = '' as $$
  with query as (select public.to_prefix_query(q) as tsq),
  opts as (select 'StartSel=⟦, StopSel=⟧, MaxWords=18, MinWords=6, MaxFragments=1, FragmentDelimiter=" … "' as o)
  (select 'problem', p.id, null::uuid, p.name,
          coalesce('#' || p.leetcode_number::text, ''), ts_rank(p.fts, query.tsq)
   from public.problems p, query
   where p.fts @@ query.tsq
   order by 6 desc limit max_results)
  union all
  (select 'attempt', a.id, a.problem_id, p.name,
          ts_headline('simple', public.headline_text(a.reflection), query.tsq, opts.o), ts_rank(a.fts, query.tsq)
   from public.attempts a join public.problems p on p.id = a.problem_id, query, opts
   where a.fts @@ query.tsq
   order by 6 desc limit max_results)
  union all
  (select 'template', t.id, null::uuid, t.name,
          ts_headline('simple', public.headline_text(
            concat_ws(' · ', t.signals, t.data_structures, t.time_complexity, t.space_complexity,
                      t.variations, t.pitfalls)), query.tsq, opts.o),
          ts_rank(t.fts, query.tsq)
   from public.templates t, query, opts
   where t.fts @@ query.tsq
   order by 6 desc limit max_results)
  union all
  (select 'code', c.id, c.template_id, t.name || ' · ' || c.title,
          ts_headline('simple', public.headline_text(regexp_replace(c.code, '\s+', ' ', 'g')), query.tsq, opts.o),
          ts_rank(c.fts, query.tsq)
   from public.code_examples c join public.templates t on t.id = c.template_id, query, opts
   where c.fts @@ query.tsq
   order by 6 desc limit max_results)
  union all
  (select 'pattern', pt.id, null::uuid, pt.title,
          ts_headline('simple', public.headline_text(concat_ws(' · ', pt.rule, pt.why, pt.example, pt.trap)), query.tsq, opts.o),
          ts_rank(pt.fts, query.tsq)
   from public.patterns pt, query, opts
   where pt.fts @@ query.tsq
   order by 6 desc limit max_results)
$$;

-- ---------------------------------------------------------------------------
-- Dashboard
-- ---------------------------------------------------------------------------

-- Daily attempt counts (with problem names), solves by difficulty and
-- per-topic coverage. One round trip; the client computes streaks.
create function public.dashboard_stats()
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with scope as (
    -- With the NeetCode 150 seeded, progress counts against the catalog;
    -- otherwise against the problems you've logged.
    select exists (select 1 from public.problems where catalog_position is not null) as catalog
  ),
  best as (
    -- Best outcome per problem: clean (any "Yes") > assisted > unsolved.
    select p.id, p.topic_id, p.difficulty,
           bool_or(a.solved = 'Yes') as clean,
           bool_or(a.solved in ('With hints', 'With solutions')) as assisted,
           count(a.id) as attempt_count
    from public.problems p
    left join public.attempts a on a.problem_id = p.id
    where not (select catalog from scope) or p.catalog_position is not null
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
    'catalog', (select catalog from scope)
  )
$$;

-- Handover §4.5: attempts whose redo/review date has come, with no newer
-- attempt of the same problem; plus patterns due for recall.
create function public.due_items(today date default current_date)
returns table (
  kind text, id uuid, problem_id uuid, title text, reason text, due_on date,
  difficulty public.difficulty, topic_id uuid
)
language sql stable security invoker set search_path = '' as $$
  select 'problem', a.id, a.problem_id, p.name,
         case when a.redo_on is not null and a.redo_on <= today then 'redo' else 'review' end,
         least(
           case when a.redo_on <= today then a.redo_on end,
           case when a.review_on <= today then a.review_on end),
         p.difficulty, p.topic_id
  from public.attempts a
  join public.problems p on p.id = a.problem_id
  where (a.redo_on <= today or a.review_on <= today)
    and not exists (
      select 1 from public.attempts newer
      where newer.problem_id = a.problem_id
        and (newer.attempted_on, newer.created_at) > (a.attempted_on, a.created_at))
  union all
  select 'pattern', pt.id, null, pt.title, 'recall', pt.next_review, null, null
  from public.patterns pt
  where pt.next_review <= today
  order by 6, 4
$$;

-- ---------------------------------------------------------------------------
-- Privileges: the authenticated role works through RLS; anon gets nothing.
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.topics, public.problems, public.attempts, public.templates,
  public.code_examples, public.patterns, public.links
  to authenticated, service_role;
grant execute on function
  public.search(text, int), public.dashboard_stats(), public.due_items(date),
  public.to_prefix_query(text), public.search_text(text), public.headline_text(text)
  to authenticated;
revoke execute on function public.search(text, int), public.dashboard_stats(), public.due_items(date)
  from anon, public;
