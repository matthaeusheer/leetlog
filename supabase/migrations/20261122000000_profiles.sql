-- ---------------------------------------------------------------------------
-- Profiles: one row per user holding their Plan and mirrored Stripe fields.
-- Readable by its owner, never writable by users; only the service role
-- (the payment webhook) writes it.
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  plan                   text not null default 'free' check (plan in ('free', 'pro', 'lifetime')),
  stripe_customer_id     text,
  stripe_subscription_id text,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
create policy "owner can read own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

-- Every new user starts on Free. Extends the sign-up trigger function.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_topics_for_user(new.id);
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

-- Existing users become Free.
insert into public.profiles (user_id)
select id from auth.users
on conflict do nothing;

-- Account deletion cascades to topics, whose delete trigger removes links.
-- That ran as the auth admin role, which has no access to public.links, so
-- deleting any user failed. Run the trigger function as its owner instead.
create or replace function public.delete_entity_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.links
  where (a_kind = tg_argv[0]::public.entity_kind and a_id = old.id)
     or (b_kind = tg_argv[0]::public.entity_kind and b_id = old.id);
  return old;
end;
$$;
revoke execute on function public.delete_entity_links() from public, anon, authenticated;
