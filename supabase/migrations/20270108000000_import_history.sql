-- ---------------------------------------------------------------------------
-- Import from LeetCode / NeetCode (#476, #510): the writes of one Import, in
-- one transaction.
--
--   * Called only by the server (service role), for the signed-in user it
--     verified: browser clients cannot call it. The rows come from the import
--     plan (src/lib/import/plan.ts), recomputed on the server from fresh data.
--   * Past the Problem limit on purpose (owner decision): the service role is
--     exempt in enforce_problem_limit(). Logging a new Problem afterwards stays
--     limited as before.
--   * Every row belongs to p_user; an Attempt only into p_user's Problems, a
--     Submission only into p_user's Attempts. Submissions already stored (same
--     site id) are skipped, so a repeat writes nothing twice.
--   * profiles.last_imports: per site, when it was last imported (Settings).
-- ---------------------------------------------------------------------------
alter table public.profiles add column last_imports jsonb not null default '{}'::jsonb;

create function public.import_history(
  p_user uuid,
  p_problems jsonb,
  p_attempts jsonb,
  p_submissions jsonb,
  p_sites text[]
) returns void
language plpgsql set search_path = '' as $$
begin
  if p_user is null then
    raise exception 'import_history: no user';
  end if;

  insert into public.problems (id, user_id, name, leetcode_number, url, difficulty, topic_id)
  select p.id, p_user, p.name, p.leetcode_number, p.url, p.difficulty, p.topic_id
  from jsonb_to_recordset(p_problems) as p (
    id uuid, name text, leetcode_number int, url text, difficulty public.difficulty, topic_id uuid);

  if exists (
    select 1 from jsonb_to_recordset(p_problems) as p (topic_id uuid)
    where p.topic_id is not null
      and not exists (select 1 from public.topics t where t.id = p.topic_id and t.user_id = p_user)
  ) then
    raise exception 'import_history: a topic is not the user''s';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_attempts) as a (problem_id uuid)
    where not exists (
      select 1 from public.problems p where p.id = a.problem_id and p.user_id = p_user)
  ) then
    raise exception 'import_history: an attempt is not in the user''s problems';
  end if;

  insert into public.attempts (id, user_id, problem_id, attempted_on, solved)
  select a.id, p_user, a.problem_id, a.attempted_on, a.solved
  from jsonb_to_recordset(p_attempts) as a (
    id uuid, problem_id uuid, attempted_on date, solved public.solve_status);

  if exists (
    select 1 from jsonb_to_recordset(p_submissions) as s (attempt_id uuid)
    where not exists (
      select 1 from public.attempts a where a.id = s.attempt_id and a.user_id = p_user)
  ) then
    raise exception 'import_history: a submission is not in the user''s attempts';
  end if;

  insert into public.submissions (
    id, user_id, attempt_id, submitted_at, site, external_id, status, language, code,
    runtime_ms, memory_kb, runtime_percentile, memory_percentile, passed_tests, total_tests,
    failed_input, actual_output, expected_output, error_message)
  select
    s.id, p_user, s.attempt_id, s.submitted_at, s.site, s.external_id, s.status, s.language,
    s.code, s.runtime_ms, s.memory_kb, s.runtime_percentile, s.memory_percentile,
    s.passed_tests, s.total_tests, s.failed_input, s.actual_output, s.expected_output,
    s.error_message
  from jsonb_to_recordset(p_submissions) as s (
    id uuid, attempt_id uuid, submitted_at timestamptz, site text, external_id text,
    status text, language text, code text, runtime_ms int, memory_kb int,
    runtime_percentile numeric, memory_percentile numeric, passed_tests int, total_tests int,
    failed_input text, actual_output text, expected_output text, error_message text)
  order by s.submitted_at
  on conflict on constraint submissions_user_site_external_key do nothing;

  if coalesce(array_length(p_sites, 1), 0) > 0 then
    insert into public.profiles (user_id, last_imports)
    select p_user, jsonb_object_agg(site, now()) from unnest(p_sites) as site
    on conflict (user_id) do update
      set last_imports = public.profiles.last_imports || excluded.last_imports;
  end if;
end;
$$;

revoke execute on function public.import_history(uuid, jsonb, jsonb, jsonb, text[])
  from public, anon, authenticated;
grant execute on function public.import_history(uuid, jsonb, jsonb, jsonb, text[])
  to service_role;
