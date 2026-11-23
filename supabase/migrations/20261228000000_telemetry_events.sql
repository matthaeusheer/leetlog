-- ---------------------------------------------------------------------------
-- Telemetry events and App errors, written by the `database` telemetry
-- provider (src/lib/telemetry, NEXT_PUBLIC_TELEMETRY_PROVIDER=database).
--
-- Service role only: RLS is on with no policies and no other role has a grant.
-- Server code inserts with the secret key; the browser posts to
-- POST /api/telemetry, which validates the body and inserts the same way.
-- No user ids, emails, IPs, user agents or cookies are stored: events carry
-- small typed props, App errors a capped message.
--
-- Grafana reads two views in `insights` (ADR 0013): insights.events and
-- insights.app_errors.
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.telemetry_events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind       text not null check (kind in ('event', 'error')),
  -- Event name (`login`, `web_vital` ...) or the error's name (`Error`, `TypeError` ...).
  name       text not null check (char_length(name) between 1 and 100),
  -- Where an App error was caught (`app`, `server:render` ...).
  source     text check (char_length(source) <= 100),
  -- Route pattern of a server-side App error, never a URL with ids or a query string.
  route      text check (char_length(route) <= 200),
  -- Next.js error digest: joins the error page's "Reference" with this row.
  digest     text check (char_length(digest) <= 100),
  message    text check (char_length(message) <= 300),
  props      jsonb check (props is null or pg_column_size(props) < 1024),
  constraint telemetry_events_message_only_for_errors check (kind = 'error' or message is null),
  constraint telemetry_events_props_only_for_events check (kind = 'event' or props is null)
);

create index if not exists telemetry_events_created_at_idx
  on public.telemetry_events (created_at);
create index if not exists telemetry_events_kind_name_created_at_idx
  on public.telemetry_events (kind, name, created_at);

alter table public.telemetry_events enable row level security;

revoke all on public.telemetry_events from public, anon, authenticated;
grant select, insert on public.telemetry_events to service_role;

-- Events: name and props only (props hold Plan, login method or Web Vital).
create or replace view insights.events as
select created_at, name, props
from public.telemetry_events
where kind = 'event';

comment on view insights.events is
  'Telemetry events (sign_up, login, checkout_started, plan_upgraded, web_vital) with their small props.';

revoke all on insights.events from public, anon, authenticated;
grant select on insights.events to insights_reader;

-- App errors: where, which route pattern, the capped message and the digest.
create or replace view insights.app_errors as
select created_at, source, route, name, message, digest
from public.telemetry_events
where kind = 'error';

comment on view insights.app_errors is
  'App errors: source, route pattern, error name, capped message and digest.';

revoke all on insights.app_errors from public, anon, authenticated;
grant select on insights.app_errors to insights_reader;
