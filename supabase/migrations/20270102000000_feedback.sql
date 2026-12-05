-- ---------------------------------------------------------------------------
-- Feedback (GLOSSARY: Feedback, ADR 0024): one row per issue a user filed from
-- the Feedback button. The text lives only on GitHub; this table only counts.
--
-- Written by the Server Action (src/features/feedback) with the secret key.
-- Service role only: RLS is on with no policies, the API roles have no grant.
--
-- Limit: 5 per user per rolling 24 h. The action asks feedback_allowed() before
-- it files the issue (fail fast); the trigger below is the guarantee, serialised
-- per user so two inserts at once cannot pass it together.
--
-- Deleting an account deletes its rows; the issues stay (they carry no identity).
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.feedback (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  issue_number integer not null check (issue_number > 0),
  created_at   timestamptz not null default now()
);

create index if not exists feedback_user_id_created_at_idx
  on public.feedback (user_id, created_at);

alter table public.feedback enable row level security;

revoke all on public.feedback from public, anon, authenticated, service_role;
grant select, insert on public.feedback to service_role;

-- True while the user has sent fewer than 5 in the last 24 hours.
create or replace function public.feedback_allowed(p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) < 5 from public.feedback
  where user_id = p_user and created_at > now() - interval '24 hours';
$$;
revoke execute on function public.feedback_allowed(uuid) from public, anon, authenticated;
grant execute on function public.feedback_allowed(uuid) to service_role;

create or replace function public.feedback_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('feedback:' || new.user_id::text, 0));
  if not public.feedback_allowed(new.user_id) then
    raise exception 'feedback_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.feedback_limit() from public, anon, authenticated;

drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit
  before insert on public.feedback
  for each row execute function public.feedback_limit();
