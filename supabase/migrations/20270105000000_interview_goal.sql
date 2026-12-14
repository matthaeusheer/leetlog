-- ---------------------------------------------------------------------------
-- Interview goal (GLOSSARY.md): the user's own words for what they practise towards,
-- shown on the Goal page and given to the Assessment. Written by the app with the service
-- role like the other profile settings (users have no write grant on profiles).
--
-- Each Assessment keeps the goal it was requested under, so the page can tell when the
-- goal changed since, and the worker's snapshot hands that goal to the model.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists interview_goal text
    check (interview_goal is null or char_length(interview_goal) between 1 and 300);

alter table public.assessments
  add column if not exists goal text check (goal is null or char_length(goal) <= 300);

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

  insert into public.assessments (user_id, goal)
  values (uid, (select p.interview_goal from public.profiles p where p.user_id = uid))
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function assessment.snapshot(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid;
begin
  select a.user_id into uid from public.assessments a where a.id = p_id;
  if not found then raise exception 'assessment_missing' using errcode = 'P0002'; end if;

  return jsonb_build_object(
    'goal', (select a.goal from public.assessments a where a.id = p_id),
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
