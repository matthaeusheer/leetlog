-- ---------------------------------------------------------------------------
-- Assessments (ADR 0023): Claude on the owner's VM judges an Assessment user's log.
--
--   assessment_users  who may request one; written only by the worker's sync from the
--                     VM's allowlist (ASSESSMENT_EMAILS). No email is stored or in code.
--   assessments       requests and their results: requested -> running -> done | failed.
--
-- The API roles may only read their own rows (Assessment users only) and file a request
-- through request_assessment(), which enforces the limits: not the Demo, one open request,
-- 5 per rolling 24 h. There is no write grant, so no write policy and no Demo policy is
-- needed (the RLS audit checks Demo policies on user-writable tables).
--
-- The worker reaches the database through a login in the no-login role assessment_worker,
-- made once per environment by an operator (no password lives here). It may only execute
-- the functions in schema `assessment`, which is not in the Data API's exposed schemas.
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.assessment_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.assessments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'requested'
               check (status in ('requested', 'running', 'done', 'failed')),
  requested_at timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz,
  error        text check (char_length(error) <= 500),
  report       jsonb check (report is null or (jsonb_typeof(report) = 'object'
                 and octet_length(report::text) <= 64000)),
  model        text check (char_length(model) <= 100),
  check (status <> 'done' or report is not null)
);

create index if not exists assessments_user_idx
  on public.assessments (user_id, requested_at desc);
-- At most one open request per user, whatever calls in parallel.
create unique index if not exists assessments_one_open_key
  on public.assessments (user_id) where status in ('requested', 'running');
-- The worker's queue.
create index if not exists assessments_open_idx
  on public.assessments (requested_at) where status in ('requested', 'running');

alter table public.assessment_users enable row level security;
alter table public.assessments enable row level security;

drop policy if exists "user can read own assessment_users row" on public.assessment_users;
create policy "user can read own assessment_users row" on public.assessment_users
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "assessment user can read own assessments" on public.assessments;
create policy "assessment user can read own assessments" on public.assessments
  for select to authenticated using (
    user_id = (select auth.uid())
    and exists (select 1 from public.assessment_users a where a.user_id = (select auth.uid()))
  );

revoke all on public.assessment_users, public.assessments from public, anon, authenticated;
grant select on public.assessment_users, public.assessments to authenticated;

-- ---------------------------------------------------------------------------
-- For the page: is the signed-in user an Assessment user? Never the Demo.
-- Invoker rights: RLS lets the user see only their own assessment_users row.
-- ---------------------------------------------------------------------------

create or replace function public.is_assessment_user() returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.assessment_users a where a.user_id = (select auth.uid())
  ) and not public.is_demo()
$$;
revoke execute on function public.is_assessment_user() from public, anon;
grant execute on function public.is_assessment_user() to authenticated;

-- ---------------------------------------------------------------------------
-- Update: files a request for the signed-in user. Serialised per user, so two calls at
-- once cannot pass the limits together. Errors are codes the app maps to messages.
-- ---------------------------------------------------------------------------

create or replace function public.request_assessment() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  new_id uuid;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if public.is_demo() then raise exception 'assessment_demo' using errcode = '42501'; end if;
  if not exists (select 1 from public.assessment_users where user_id = uid) then
    raise exception 'assessment_not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('assessment_request:' || uid::text, 0));

  if exists (
    select 1 from public.assessments
    where user_id = uid and status in ('requested', 'running')
  ) then
    raise exception 'assessment_open' using errcode = 'P0001';
  end if;
  -- A request the worker never started (it timed out waiting) cost nothing and does not count.
  if (select count(*) from public.assessments
      where user_id = uid and requested_at > now() - interval '24 hours'
        and not (status = 'failed' and started_at is null)) >= 5 then
    raise exception 'assessment_limit' using errcode = 'P0001';
  end if;

  insert into public.assessments (user_id) values (uid) returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.request_assessment() from public, anon;
grant execute on function public.request_assessment() to authenticated;

-- ---------------------------------------------------------------------------
-- The worker's schema and role.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'assessment_worker') then
    create role assessment_worker nologin;
  end if;
end
$$;

create schema if not exists assessment;
revoke all on schema assessment from public, anon, authenticated;
grant usage on schema assessment to assessment_worker;

-- Functions added later start closed; each one is granted to assessment_worker explicitly,
-- and each one also revokes explicitly (a per-schema revoke cannot undo a global default).
alter default privileges in schema assessment revoke all on tables from public, anon, authenticated;
alter default privileges in schema assessment revoke all on functions from public, anon, authenticated;

-- Replaces the set of Assessment users with the accounts whose email (any case) is in
-- `emails`. The Demo user is never one. Returns how many there are now. An empty list
-- clears the set; NULL is refused, so a missing setting cannot wipe it by accident.
create or replace function assessment.sync_users(emails text[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  wanted uuid[];
begin
  if emails is null then raise exception 'assessment_emails_missing' using errcode = '22004'; end if;
  select coalesce(array_agg(u.id), '{}') into wanted
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  where u.deleted_at is null
    and not coalesce(p.is_demo, false)
    and lower(u.email) in (select lower(trim(e)) from unnest(emails) e);

  delete from public.assessment_users where user_id <> all (wanted);
  insert into public.assessment_users (user_id)
  select unnest(wanted) on conflict do nothing;
  return cardinality(wanted);
end;
$$;

-- Fails what got stuck (a request nobody claimed, or a run that never finished, within
-- 15 min), then takes the oldest request of a current Assessment user and marks it running.
-- Returns no row when there is nothing to do.
create or replace function assessment.claim() returns table (id uuid, user_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  picked public.assessments;
begin
  update public.assessments a
  set status = 'failed', error = 'timeout', finished_at = now()
  where (a.status = 'requested' and a.requested_at < now() - interval '15 minutes')
     or (a.status = 'running' and a.started_at < now() - interval '15 minutes');

  select a.* into picked
  from public.assessments a
  where a.status = 'requested'
    and exists (select 1 from public.assessment_users u where u.user_id = a.user_id)
  order by a.requested_at, a.id
  limit 1
  for update of a skip locked;
  if not found then return; end if;

  update public.assessments a set status = 'running', started_at = now() where a.id = picked.id;
  return query select picked.id, picked.user_id;
end;
$$;

-- What the model reads about one Assessment's user: their Topics, Problems and Attempts
-- (Reflections cut to 500 characters), today, and their previous done Assessment.
-- `today` is the server's date, or the user's latest Attempt date when that is later
-- (Attempt dates are the user's local dates, which can be a day ahead of UTC).
-- No emails, no ids: Attempts name their Problem, Problems name their Topic.
create or replace function assessment.snapshot(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid;
begin
  select a.user_id into uid from public.assessments a where a.id = p_id;
  if not found then raise exception 'assessment_missing' using errcode = 'P0002'; end if;

  return jsonb_build_object(
    'today', greatest(current_date,
               (select max(at.attempted_on) from public.attempts at where at.user_id = uid)),
    'topics', coalesce((
      select jsonb_agg(jsonb_build_object('name', t.name, 'position', t.position)
                       order by t.position, t.name)
      from public.topics t where t.user_id = uid), '[]'::jsonb),
    'problems', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', p.name,
               'leetcode_number', p.leetcode_number,
               'topic', t.name,
               'difficulty', p.difficulty)
             order by p.name)
      from public.problems p
      left join public.topics t on t.id = p.topic_id
      where p.user_id = uid), '[]'::jsonb),
    'attempts', coalesce((
      select jsonb_agg(jsonb_build_object(
               'problem', p.name,
               'date', at.attempted_on,
               'minutes', at.time_taken_min,
               'solved', at.solved,
               'reflection', left(at.reflection, 500))
             order by at.attempted_on, at.created_at)
      from public.attempts at
      join public.problems p on p.id = at.problem_id
      where at.user_id = uid), '[]'::jsonb),
    'previous', (
      select jsonb_build_object('report', a.report, 'finished_at', a.finished_at)
      from public.assessments a
      where a.user_id = uid and a.status = 'done' and a.id <> p_id
      order by a.finished_at desc
      limit 1)
  );
end;
$$;

-- Stores the validated report of a running Assessment.
create or replace function assessment.complete(p_id uuid, p_report jsonb, p_model text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.assessments
  set status = 'done', report = p_report, model = p_model, error = null, finished_at = now()
  where id = p_id and status = 'running';
  if not found then raise exception 'assessment_not_running' using errcode = 'P0001'; end if;
end;
$$;

-- Fails an open Assessment with a short reason the user may see.
create or replace function assessment.fail(p_id uuid, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.assessments
  set status = 'failed', error = left(coalesce(p_error, 'failed'), 500), finished_at = now()
  where id = p_id and status in ('requested', 'running');
  if not found then raise exception 'assessment_not_open' using errcode = 'P0001'; end if;
end;
$$;

revoke all on function assessment.sync_users(text[]) from public, anon, authenticated;
revoke all on function assessment.claim() from public, anon, authenticated;
revoke all on function assessment.snapshot(uuid) from public, anon, authenticated;
revoke all on function assessment.complete(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function assessment.fail(uuid, text) from public, anon, authenticated;
grant execute on function assessment.sync_users(text[]) to assessment_worker;
grant execute on function assessment.claim() to assessment_worker;
grant execute on function assessment.snapshot(uuid) to assessment_worker;
grant execute on function assessment.complete(uuid, jsonb, text) to assessment_worker;
grant execute on function assessment.fail(uuid, text) to assessment_worker;
