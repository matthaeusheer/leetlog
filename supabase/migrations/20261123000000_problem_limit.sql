-- ---------------------------------------------------------------------------
-- Problem limit: a Free user cannot create a 21st Problem. Enforced here, in
-- the database, so no client (web app, API, future feature) can bypass it.
--
-- Only INSERTs on public.problems are limited. Updates, deletes, Attempts,
-- templates and patterns are untouched, and existing data is never hidden or
-- deleted when a Plan changes (a lapsed user keeps all their Problems).
--
-- The error is recognisable by the UI: SQLSTATE P0001 (raise_exception),
-- message 'problem_limit_reached', hint 'problem_limit_reached'. PostgREST
-- returns it as { code: 'P0001', message: 'problem_limit_reached', ... }.
--
-- Deliberate bypass: trusted server-side roles (service_role, postgres,
-- supabase_admin) are exempt. That is how supabase/seed.sql inserts Larry's
-- 35 Problems while he is Free, and how scripts/import-sheet.ts (which uses
-- the secret key) imports any volume. The function is SECURITY INVOKER so
-- current_user is the caller's real role; browser clients (authenticated)
-- are never exempt.
-- ---------------------------------------------------------------------------

create function public.enforce_problem_limit() returns trigger
language plpgsql set search_path = '' as $$
declare
  free_limit constant int := 20;
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if coalesce(
       (select plan from public.profiles where user_id = new.user_id), 'free'
     ) = 'free'
     and (select count(*) from public.problems where user_id = new.user_id) >= free_limit
  then
    raise exception 'problem_limit_reached'
      using errcode = 'P0001', hint = 'problem_limit_reached';
  end if;
  return new;
end;
$$;

create trigger problems_enforce_limit before insert on public.problems
  for each row execute function public.enforce_problem_limit();
