-- ---------------------------------------------------------------------------
-- Processed Stripe webhook events. The webhook records an event id after
-- applying it, so a replayed event is a no-op. Service role only: RLS is on
-- with no policies, and no other role has any grant.
-- ---------------------------------------------------------------------------

create table public.stripe_events (
  id           text primary key,  -- Stripe event id (evt_...)
  type         text not null,
  processed_at timestamptz not null default now()
);

alter table public.stripe_events enable row level security;

revoke all on public.stripe_events from anon, authenticated;
grant select, insert on public.stripe_events to service_role;
