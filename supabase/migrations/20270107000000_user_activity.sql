-- ---------------------------------------------------------------------------
-- Users dashboard (ADR 0026): Minutes in app and Visits per user per day, and
-- two `insights` views that name people (Display Name + email) for the owner.
--
-- public.user_activity_days is written only by public.record_activity(), which
-- the app shell's heartbeat calls with the user's session; RLS is on with no
-- policies and the API roles have no grant on the table.
--
-- Counting (GLOSSARY.md: Minutes in app, Visit):
--   a ping >= 50 s after the user's last counted ping adds a minute,
--   a ping > 30 min after it also starts a Visit,
--   a closer ping changes nothing.
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.user_activity_days (
  user_id        uuid not null references auth.users (id) on delete cascade,
  -- The user's local date (the browser's timezone), like attempts.attempted_on.
  day            date not null,
  active_minutes int not null default 0 check (active_minutes >= 0),
  visits         int not null default 0 check (visits >= 0),
  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.user_activity_days enable row level security;
revoke all on public.user_activity_days from public, anon, authenticated;
grant select, insert, update, delete on public.user_activity_days to service_role;

create or replace function public.record_activity(p_tz text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  tz text := 'UTC';
  today date;
  last_seen timestamptz;
  ts timestamptz := now();
begin
  if uid is null or public.is_demo() then return; end if;
  if p_tz is not null and char_length(p_tz) <= 64
     and exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    tz := p_tz;
  end if;
  today := (ts at time zone tz)::date;

  -- One ping at a time per user, so two tabs cannot both count the same minute.
  perform pg_advisory_xact_lock(hashtextextended('record_activity:' || uid::text, 0));

  select max(d.last_seen_at) into last_seen
  from public.user_activity_days d where d.user_id = uid;

  if last_seen is not null and ts - last_seen < interval '50 seconds' then return; end if;

  insert into public.user_activity_days as d
    (user_id, day, active_minutes, visits, first_seen_at, last_seen_at)
  values (
    uid, today, 1,
    case when last_seen is null or ts - last_seen > interval '30 minutes' then 1 else 0 end,
    ts, ts
  )
  on conflict (user_id, day) do update set
    active_minutes = d.active_minutes + 1,
    visits = d.visits + excluded.visits,
    last_seen_at = excluded.last_seen_at;
end;
$$;

comment on function public.record_activity(text) is
  'Heartbeat of the app shell: counts a Minute in app (>= 50 s apart) and a Visit (> 30 min apart) for the signed-in user, on their local day.';

revoke all on function public.record_activity(text) from public, anon, authenticated;
grant execute on function public.record_activity(text) to authenticated;

-- ---------------------------------------------------------------------------
-- insights (ADR 0026 amends ADR 0013 for these two views): counts per person,
-- never their reflections, code or Problem names.
-- ---------------------------------------------------------------------------

-- One row per user per Usage day: an Attempt dated that day, a new Problem
-- (by its UTC creation date) or Minutes in app.
create or replace view insights.user_days as
with attempts as (
  select user_id, attempted_on as day, count(*)::int as attempts
  from public.attempts group by 1, 2
), problems as (
  select user_id, (created_at at time zone 'UTC')::date as day, count(*)::int as new_problems
  from public.problems group by 1, 2
), keys as (
  select user_id, day from attempts
  union select user_id, day from problems
  union select user_id, day from public.user_activity_days
)
select
  k.user_id,
  k.day,
  coalesce(a.attempts, 0) as attempts,
  coalesce(p.new_problems, 0) as new_problems,
  coalesce(u.active_minutes, 0) as active_minutes,
  coalesce(u.visits, 0) as visits
from keys k
left join attempts a using (user_id, day)
left join problems p using (user_id, day)
left join public.user_activity_days u using (user_id, day);

comment on view insights.user_days is
  'One row per user per Usage day: Attempts, new Problems, Minutes in app, Visits (ADR 0026).';

revoke all on insights.user_days from public, anon, authenticated;
grant select on insights.user_days to insights_reader;

-- One row per account, named (Display Name + email), with its totals.
create or replace view insights.user_accounts as
select
  u.id as user_id,
  u.email::text as email,
  p.username as display_name,
  coalesce(p.plan, 'free') as plan,
  (
    u.id::text like 'd0000000-0000-4000-8000-%'
    or coalesce(u.email, '') like '%@leetlog.test'
    or coalesce(p.is_demo, false)
  ) as seeded,
  u.created_at,
  u.last_sign_in_at,
  (select count(*)::int from public.problems x where x.user_id = u.id) as problems,
  (select count(*)::int from public.attempts x where x.user_id = u.id) as attempts,
  (select count(*)::int from public.submissions x where x.user_id = u.id) as submissions,
  (select max(d.day) from insights.user_days d where d.user_id = u.id) as last_active_on
from auth.users u
left join public.profiles p on p.user_id = u.id
where u.deleted_at is null;

comment on view insights.user_accounts is
  'One row per account: id, email, Display Name, Plan, Seeded flag, sign-up, last sign-in, totals, last Usage day (ADR 0026).';

revoke all on insights.user_accounts from public, anon, authenticated;
grant select on insights.user_accounts to insights_reader;
