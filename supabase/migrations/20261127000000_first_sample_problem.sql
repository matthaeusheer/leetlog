-- ---------------------------------------------------------------------------
-- First run: every new user gets one sample Problem ("First Sample Problem")
-- with one Attempt, so the dashboard is never empty. Created once, inside the
-- sign-up trigger (email, Google and admin-created users alike). Nothing
-- recreates it later, so it stays gone after the user deletes it. Templates
-- and patterns stay empty. Existing users are not touched.
-- ---------------------------------------------------------------------------

create or replace function public.seed_sample_problem_for_user(target_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  new_problem uuid;
begin
  insert into public.problems (user_id, name, topic_id, difficulty, solved_before)
  values (
    target_user,
    'First Sample Problem',
    (select id from public.topics where user_id = target_user and name = 'Arrays & Hashing'),
    'Easy',
    false
  )
  returning id into new_problem;

  insert into public.attempts (user_id, problem_id, attempted_on, time_taken_min, solved, reflection)
  values (
    target_user, new_problem, current_date, 15, 'Yes',
    'This is an example. You can safely delete this.'
  );
end;
$$;
revoke execute on function public.seed_sample_problem_for_user(uuid) from public, anon, authenticated;

-- Extends the sign-up trigger function (profile first, so the Problem limit
-- trigger sees a Free profile; security definer runs as postgres, which the
-- limit exempts anyway).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for_user(new.id);
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  perform public.seed_sample_problem_for_user(new.id);
  return new;
end;
$$;
