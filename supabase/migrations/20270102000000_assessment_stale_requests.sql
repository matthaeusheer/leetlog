-- ---------------------------------------------------------------------------
-- Update after a dead request (ADR 0023, #436). claim() fails requests and runs older
-- than 15 minutes, but only while the worker runs: with the VM down, an open request
-- stayed open and refused every Update as assessment_open. request_assessment() now
-- fails the user's own stale request by the same rule first, so the card's "The analyser
-- did not answer." always comes with a working Update.
--
-- Idempotent: it also runs on Production at the next Release.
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

  -- As claim(): a request nobody picked up, or a run that never finished, in 15 minutes.
  update public.assessments a
  set status = 'failed', error = 'timeout', finished_at = now()
  where a.user_id = uid
    and ((a.status = 'requested' and a.requested_at < now() - interval '15 minutes')
      or (a.status = 'running' and a.started_at < now() - interval '15 minutes'));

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
