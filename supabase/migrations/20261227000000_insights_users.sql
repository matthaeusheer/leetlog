-- ---------------------------------------------------------------------------
-- Insights: a read-only schema for the Business dashboard (ADR 0013).
--
-- `insights` holds views without emails, user ids or other personal data.
-- The no-login role `insights_reader` may use the schema and select its views,
-- nothing else. Each environment gets one login role in it for Grafana, made
-- once by an operator (ops/insights/README.md); no password lives here.
--
-- The views are owned by postgres and are not security_invoker, so the reader
-- needs no grant on the tables behind them. anon and authenticated get nothing,
-- and the schema is not in the Data API's exposed schemas.
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'insights_reader') then
    create role insights_reader nologin;
  end if;
end
$$;

create schema if not exists insights;
revoke all on schema insights from public, anon, authenticated;
grant usage on schema insights to insights_reader;

-- Views added by later migrations start closed to the API roles; each one is
-- granted to insights_reader explicitly. A per-schema revoke cannot undo a
-- global default grant, so each view also revokes explicitly, and the RLS
-- audit (supabase/tests/rls-audit.test.ts) fails on any grant to the API roles.
alter default privileges in schema insights revoke all on tables from public, anon, authenticated;
alter default privileges in schema insights revoke all on functions from public, anon, authenticated;

-- One row per account. `seeded` marks Seeded accounts (Personas: fixed ids
-- d0000000-0000-4000-8000-... and @leetlog.test emails; the Demo user:
-- profiles.is_demo), which business numbers leave out.
create or replace view insights.users as
select
  u.created_at,
  u.last_sign_in_at,
  coalesce(p.plan, 'free') as plan,
  (
    u.id::text like 'd0000000-0000-4000-8000-%'
    or coalesce(u.email, '') like '%@leetlog.test'
    or coalesce(p.is_demo, false)
  ) as seeded
from auth.users u
left join public.profiles p on p.user_id = u.id
where u.deleted_at is null;

comment on view insights.users is
  'One row per account: created, last sign-in, Plan, Seeded-account flag. No emails or ids.';

revoke all on insights.users from public, anon, authenticated;
grant select on insights.users to insights_reader;
