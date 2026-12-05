-- ---------------------------------------------------------------------------
-- Submissions (ADR 0021, docs/specs/attempt-submissions-grill.md): one judged
-- submit on LeetCode or NeetCode during an Attempt, sent by the Extension.
--
--   * Rows come and go with their Attempt (and so with its Problem and the account).
--   * Never edited: select, insert and delete only. A retry inserts the same
--     id again; the app skips ids and LeetCode ids it already has.
--   * LeetCode's submission id is unique per user and site, so a submit is
--     stored once even when two requests carry it.
--   * At most 50 per Attempt, enforced below for every role.
--   * Text limits in the same form as 20261126000001_text_limits.sql; keep
--     them in sync with src/lib/limits.ts (src/lib/limits.test.ts reads both).
-- ---------------------------------------------------------------------------

create table public.submissions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  attempt_id         uuid not null references public.attempts (id) on delete cascade,
  submitted_at       timestamptz not null,
  site               text not null check (site in ('leetcode', 'neetcode')),
  external_id        text,
  status             text not null check (status in (
                       'accepted', 'wrong_answer', 'time_limit_exceeded',
                       'memory_limit_exceeded', 'output_limit_exceeded',
                       'runtime_error', 'compile_error', 'other')),
  language           text,
  -- Null when the submitted code was longer than the limit (ADR 0021).
  code               text,
  runtime_ms         int check (runtime_ms is null or runtime_ms >= 0),
  memory_kb          int check (memory_kb is null or memory_kb >= 0),
  runtime_percentile numeric(5, 2) check (runtime_percentile between 0 and 100),
  memory_percentile  numeric(5, 2) check (memory_percentile between 0 and 100),
  passed_tests       int check (passed_tests is null or passed_tests >= 0),
  total_tests        int check (total_tests is null or total_tests >= 0),
  failed_input       text,
  actual_output      text,
  expected_output    text,
  error_message      text,
  created_at         timestamptz not null default now(),
  check (passed_tests is null or total_tests is null or passed_tests <= total_tests),
  -- Nulls are distinct: submits without a LeetCode id never collide.
  constraint submissions_user_site_external_key unique (user_id, site, external_id)
);
create index submissions_attempt_idx on public.submissions (attempt_id, submitted_at);

do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      ('submissions',   'external_id',      100),
      ('submissions',   'language',         50),
      ('submissions',   'code',             65536),
      ('submissions',   'failed_input',     8000),
      ('submissions',   'actual_output',    8000),
      ('submissions',   'expected_output',  8000),
      ('submissions',   'error_message',    8000)
    ) as limits (table_name, column_name, max_length)
  loop
    execute format(
      'alter table public.%I add constraint %I check (char_length(%I) <= %s)',
      rule.table_name, rule.table_name || '_' || rule.column_name || '_len',
      rule.column_name, rule.max_length);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- At most 50 per Attempt. SQLSTATE P0001, message and hint
-- 'submission_limit_reached'. The advisory lock serializes inserts into one
-- Attempt, so two requests cannot both take the 50th place. A row that is
-- already stored (same id, or same LeetCode id) is let through: the insert
-- then skips it or fails on the key, it never adds one.
-- ---------------------------------------------------------------------------

create function public.enforce_submission_limit() returns trigger
language plpgsql set search_path = '' as $$
declare
  max_per_attempt constant int := 50;
begin
  perform pg_advisory_xact_lock(hashtextextended('submissions:' || new.attempt_id::text, 0));
  if exists (select 1 from public.submissions s where s.id = new.id)
     or (new.external_id is not null and exists (
       select 1 from public.submissions s
       where s.user_id = new.user_id and s.site = new.site and s.external_id = new.external_id))
  then
    return new;
  end if;
  if (select count(*) from public.submissions s where s.attempt_id = new.attempt_id)
     >= max_per_attempt
  then
    raise exception 'submission_limit_reached'
      using errcode = 'P0001', hint = 'submission_limit_reached';
  end if;
  return new;
end;
$$;
revoke execute on function public.enforce_submission_limit() from public, anon, authenticated;

create trigger submissions_enforce_limit before insert on public.submissions
  for each row execute function public.enforce_submission_limit();

-- ---------------------------------------------------------------------------
-- Access: own rows; a new row only into one of the user's own Attempts. No
-- update. The Demo is read-only as on every table (20261125000001): the
-- restrictive update policy guards nothing today, it keeps the table in line
-- with supabase/tests/rls-audit.test.ts should an update grant ever appear.
-- ---------------------------------------------------------------------------

alter table public.submissions enable row level security;

create policy "owner can read" on public.submissions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "owner can add to own attempts" on public.submissions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.attempts a
      where a.id = attempt_id and a.user_id = (select auth.uid())));
create policy "owner can delete" on public.submissions
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "demo is read-only (insert)" on public.submissions as restrictive
  for insert to authenticated with check (not public.is_demo());
create policy "demo is read-only (update)" on public.submissions as restrictive
  for update to authenticated using (not public.is_demo()) with check (not public.is_demo());
create policy "demo is read-only (delete)" on public.submissions as restrictive
  for delete to authenticated using (not public.is_demo());

revoke all on public.submissions from public, anon, authenticated;
grant select, insert, delete on public.submissions to authenticated;
grant all on public.submissions to service_role;
