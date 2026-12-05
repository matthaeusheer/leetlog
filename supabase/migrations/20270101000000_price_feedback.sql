-- ---------------------------------------------------------------------------
-- Price feedback (ADR 0022): what a visitor would pay for Pro or Lifetime,
-- sent from the form below the pricing cards on /home.
--
-- Service role only: RLS is on with no policies and no other role has a grant.
-- The server action `sendPriceFeedback` parses the form and inserts with the
-- secret key. No user id, email, IP or user agent is stored: only the sender
-- kind, derived from the session's Plan.
--
-- Grafana reads insights.price_feedback (ADR 0013).
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.price_feedback (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  plan        text not null check (plan in ('pro', 'lifetime')),
  -- USD cents, $0 to $1,000. 0 = "wouldn't pay".
  price_cents integer not null check (price_cents between 0 and 100000),
  note        text check (char_length(note) between 1 and 500),
  -- Who sent it: a visitor (signed out) or a user on the given Plan.
  viewer      text not null check (viewer in ('visitor', 'free', 'pro', 'lifetime'))
);

create index if not exists price_feedback_created_at_idx
  on public.price_feedback (created_at);

alter table public.price_feedback enable row level security;

revoke all on public.price_feedback from public, anon, authenticated;
grant select, insert on public.price_feedback to service_role;

create or replace view insights.price_feedback as
select created_at, plan, price_cents, viewer, note
from public.price_feedback;

comment on view insights.price_feedback is
  'Price feedback: the price a sender would pay for a Plan (USD cents), the sender kind and an optional note.';

revoke all on insights.price_feedback from public, anon, authenticated;
grant select on insights.price_feedback to insights_reader;
