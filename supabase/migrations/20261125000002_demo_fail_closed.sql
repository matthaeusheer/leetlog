-- ---------------------------------------------------------------------------
-- Demo mode, part 3: is_demo() fails closed.
--
-- Before, a signed-in user without a profile row (or any lookup that came back
-- empty) was "not demo" and could write. Now anyone who cannot be positively
-- identified as a non-demo user counts as demo, so the restrictive policies
-- refuse their writes. Real users always have a profile (handle_new_user
-- trigger, backfilled in 20261122000000_profiles.sql). The function stays
-- SECURITY DEFINER with an empty search_path (every reference is qualified),
-- callable by signed-in users only; the policies call it as public.is_demo().
-- ---------------------------------------------------------------------------

create or replace function public.is_demo() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.is_demo from public.profiles p where p.user_id = (select auth.uid())),
    true
  )
$$;
revoke execute on function public.is_demo() from public, anon;
grant execute on function public.is_demo() to authenticated;
