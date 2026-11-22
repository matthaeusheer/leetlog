-- Demo data (docs/specs/demo-mode.md). Defines public.reset_demo(): in one
-- transaction it deletes the demo user's rows and reinserts a hand-curated log
-- with dates relative to today. Safe to re-run; the demo user's id never changes.
--
-- Applied by scripts/seed-demo.sh (local and production) and nightly by the
-- demo-reset workflow. It is NOT a migration and NOT part of seed.sql.
-- The demo user itself (auth user + profiles.is_demo) is created by
-- scripts/seed-demo.ts; reset_demo() raises if there is none.

create or replace function public.reset_demo() returns void
language plpgsql set search_path = '' as $$
declare
  uid uuid;
  topic_id uuid;
  problem_id uuid;
  item record;
begin
  select user_id into uid from public.profiles where is_demo order by created_at limit 1;
  if uid is null then
    raise exception 'no demo user: run scripts/seed-demo.sh first';
  end if;

  -- Wipe (links first: there is no FK from links to the entities).
  delete from public.links where user_id = uid;
  delete from public.attempts where user_id = uid;
  delete from public.code_examples where user_id = uid;
  delete from public.templates where user_id = uid;
  delete from public.patterns where user_id = uid;
  delete from public.problems where user_id = uid;

  update public.profiles set plan = 'lifetime' where user_id = uid;
  perform public.seed_topics_for_user(uid);

  for item in
    select * from (values
      ('Two Sum', 1, 'Easy', 'Arrays & Hashing', 'Yes', 12),
      ('Valid Parentheses', 20, 'Easy', 'Stack', 'Yes', 9),
      ('Binary Search', 704, 'Easy', 'Binary Search', 'Yes', 8)
    ) as p (name, num, diff, topic, solved, minutes)
  loop
    select id into topic_id from public.topics where user_id = uid and name = item.topic;
    insert into public.problems (user_id, name, leetcode_number, difficulty, topic_id, solved_before)
    values (uid, item.name, item.num, item.diff::public.difficulty, topic_id, true)
    returning id into problem_id;
    insert into public.attempts (user_id, problem_id, attempted_on, time_taken_min, solved)
    values (uid, problem_id, current_date - 3, item.minutes, item.solved::public.solve_status);
  end loop;
end;
$$;

-- Only the service role and postgres may run it.
revoke execute on function public.reset_demo() from public, anon, authenticated;
