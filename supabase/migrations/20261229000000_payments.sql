-- ---------------------------------------------------------------------------
-- Payments: money received through Stripe (GLOSSARY: Payment, Revenue).
--
-- Written only by the Stripe webhook (src/app/api/stripe/webhook/route.ts,
-- decision in src/lib/stripe/payment-from-event.ts) with the secret key: a paid
-- checkout of this environment (first Pro payment, Lifetime) and each Pro
-- renewal (`invoice.paid`, billing reason `subscription_cycle`). One row per
-- Stripe object (Checkout Session or invoice id), so a replayed event inserts
-- nothing (`on conflict (stripe_object_id) do nothing`).
--
-- Service role only: RLS is on with no policies, the API roles have no grant,
-- and service_role may only select and insert. Refunds are not recorded yet,
-- and Payments before this migration are not backfilled.
--
-- Deleting an account keeps its Payments (money that was received stays
-- Revenue) but unlinks them: user_id becomes null. `seeded` is decided when
-- the row is written, because the deploy deletes and re-creates the Personas,
-- which would otherwise turn their Payments into a real user's.
--
-- Grafana reads insights.payments (ADR 0013): no ids of any kind.
--
-- Idempotent: it also runs on Production at the next Release.
-- ---------------------------------------------------------------------------

create table if not exists public.payments (
  id               bigint generated always as identity primary key,
  -- The Checkout Session id (cs_...) or the invoice id (in_...).
  stripe_object_id text not null unique check (char_length(stripe_object_id) between 1 and 255),
  user_id          uuid references auth.users (id) on delete set null,
  plan             text not null check (plan in ('pro', 'lifetime')),
  kind             text not null check (kind in ('first', 'renewal')),
  -- In the smallest currency unit (cents), as Stripe reports it.
  amount           integer not null check (amount >= 0),
  -- ISO 4217, lowercase as Stripe sends it.
  currency         text not null check (currency ~ '^[a-z]{3}$'),
  paid_at          timestamptz not null,
  -- A Seeded account's Payment (set by the trigger below; same rule as insights.users).
  seeded           boolean not null default false,
  created_at       timestamptz not null default now()
);

create index if not exists payments_paid_at_idx on public.payments (paid_at);
create index if not exists payments_user_id_idx on public.payments (user_id);

alter table public.payments enable row level security;

revoke all on public.payments from public, anon, authenticated, service_role;
grant select, insert on public.payments to service_role;
grant usage on sequence public.payments_id_seq to service_role;

-- Seeded accounts: the Personas (fixed ids d0000000-0000-4000-8000-..., @leetlog.test
-- emails) and the Demo user (profiles.is_demo). Keep in sync with insights.users.
-- SECURITY DEFINER because service_role cannot read auth.users; it only reads.
create or replace function public.payments_set_seeded()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.seeded := coalesce(new.user_id::text like 'd0000000-0000-4000-8000-%', false)
    or exists (select 1 from auth.users u where u.id = new.user_id and coalesce(u.email, '') like '%@leetlog.test')
    or exists (select 1 from public.profiles p where p.user_id = new.user_id and p.is_demo);
  return new;
end;
$$;

revoke all on function public.payments_set_seeded() from public, anon, authenticated, service_role;

drop trigger if exists payments_set_seeded on public.payments;
create trigger payments_set_seeded
  before insert on public.payments
  for each row execute function public.payments_set_seeded();

-- Payments for the Business dashboard: when, which Plan, first or renewal, how much.
create or replace view insights.payments as
select paid_at, plan, kind, amount, currency, seeded
from public.payments;

comment on view insights.payments is
  'Payments: paid at, Plan, kind (first or renewal), amount in the smallest currency unit, currency, Seeded-account flag. No ids.';

revoke all on insights.payments from public, anon, authenticated;
grant select on insights.payments to insights_reader;
