-- Beta users and the owner's Lifetime plan. Run in the Supabase SQL editor
-- (service role). Users cannot write profiles.plan, so this is ops-only.
--
-- Beta users need no migration: every account already has a profiles row with
-- plan = 'free' (backfilled by 20261122000000_profiles.sql, created on sign-up
-- since). Free users over the Problem limit keep their data and lapse to
-- read-only for new Problems.
--
-- Open sign-ups also need two settings outside the database:
--   1. Supabase dashboard > Authentication > Sign In / Providers:
--      turn "Allow new users to sign up" on.
--   2. Leave ALLOWED_EMAILS unset (or empty) in Vercel production.
--
-- Replace the email below, run the whole script, and check both result sets.

-- 1. Before: is the owner's account there?
select u.id, u.email, p.plan
from auth.users u
left join public.profiles p on p.user_id = u.id
where lower(u.email) = lower('you@example.com');

-- 2. Grant Lifetime (idempotent; updates 0 rows if the email is wrong).
update public.profiles
set plan = 'lifetime'
where user_id = (select id from auth.users where lower(email) = lower('you@example.com'));

-- 3. After: everyone's plan, owner should be the only 'lifetime' row.
select plan, count(*) from public.profiles group by plan order by plan;
