-- ---------------------------------------------------------------------------
-- Demo mode, part 1: mark the demo user.
--
-- The demo user is a real auth user (created by scripts/seed-demo.ts) whose
-- profile has is_demo = true. The app signs in as that user on the server for
-- visitors who click "Try the demo" (docs/specs/demo-mode.md). Only the
-- service role can set the flag: profiles has no user write policy.
-- ---------------------------------------------------------------------------

alter table public.profiles add column is_demo boolean not null default false;

-- At most one demo user.
create unique index profiles_single_demo_key on public.profiles (is_demo) where is_demo;

-- True when the calling user is the demo user. SECURITY DEFINER so it reads
-- the profile regardless of the caller's own privileges; it only ever answers
-- about auth.uid(), so it leaks nothing. Used by the read-only RLS policies.
create function public.is_demo() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.is_demo from public.profiles p where p.user_id = (select auth.uid())),
    false
  )
$$;
revoke execute on function public.is_demo() from public, anon;
grant execute on function public.is_demo() to authenticated;
