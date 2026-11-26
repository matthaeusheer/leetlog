-- ---------------------------------------------------------------------------
-- First-run hint: new sign-ups no longer get the Sample Problem. The sign-up
-- trigger keeps Topics, the profile row and the Default knowledge; the app's
-- First-run hint points a new user at "Log attempt" instead. Existing accounts
-- keep their Sample Problem (no data is touched here). The function
-- seed_sample_problem_for_user stays, unused: this migration only replaces the trigger.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for_user(new.id);
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  perform public.seed_default_knowledge_for_user(new.id);
  return new;
end;
$$;
