-- ---------------------------------------------------------------------------
-- Display Name (was Username): a name to show, not an identifier.
--   * No longer unique: "Peter" may belong to two people. Nothing looks a user
--     up by it, so the unique index goes (and with it the "taken" error).
--   * Format: 2-30 characters, trimmed, inner whitespace collapsed to one
--     space, no control or invisible characters. Letters of any alphabet, spaces and
--     punctuation are fine ("Peter Pan"). Case is kept.
--   * The default (email rule) is still the lowercased local part of the
--     email, URL-safe, now without a number suffix.
-- The column keeps its name, `profiles.username`: a rename would break the
-- running app during a deploy. Only the product word changes.
--
-- The first-run sample Problem is now "My First Problem" (same Attempt and
-- reflection). Existing users' sample problems are not touched.
-- Additive and idempotent.
-- ---------------------------------------------------------------------------

drop index if exists public.profiles_username_lower_key;
drop index if exists public.profiles_username_key;

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
    check (
      char_length(username) between 2 and 30
      and username !~ '^\s|\s$|\s\s|[[:cntrl:]]'
      -- zero-width and joiner characters, bidi marks and overrides, BOM, blank-looking fillers
      and username !~ '[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u2800\u3164\u115F\u1160\uFFA0]'
    );

-- No collision handling any more; the second argument is kept so callers and
-- the signature stay as they were.
create or replace function public.derive_username(email text, exclude_user uuid default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  base text;
begin
  base := regexp_replace(lower(split_part(coalesce(email, ''), '@', 1)), '[^a-z0-9_-]+', '-', 'g');
  base := left(btrim(base, '-_'), 24);
  if length(base) < 2 then base := 'user'; end if;
  return base;
end;
$$;
revoke execute on function public.derive_username(text, uuid) from public, anon, authenticated;

create or replace function public.seed_sample_problem_for_user(target_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  new_problem uuid;
begin
  insert into public.problems (user_id, name, topic_id, difficulty, solved_before)
  values (
    target_user,
    'My First Problem',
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
