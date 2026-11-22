-- ---------------------------------------------------------------------------
-- Usernames keep the case the user typed (Alice stays Alice). Uniqueness is
-- still case-insensitive: a unique index on lower(username). Additive and
-- idempotent. Default (derived) usernames stay lowercase.
-- ---------------------------------------------------------------------------

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
    check (username ~ '^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$');

drop index if exists public.profiles_username_key;
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- The collision check for derived defaults must ignore case too.
create or replace function public.derive_username(email text, exclude_user uuid default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  base := regexp_replace(lower(split_part(coalesce(email, ''), '@', 1)), '[^a-z0-9_-]+', '-', 'g');
  base := left(btrim(base, '-_'), 24);
  if length(base) < 2 then base := 'user'; end if;
  candidate := base;
  while exists (
    select 1 from public.profiles
    where lower(username) = lower(candidate) and user_id is distinct from exclude_user
  ) loop
    n := n + 1;
    candidate := base || n;
  end loop;
  return candidate;
end;
$$;
revoke execute on function public.derive_username(text, uuid) from public, anon, authenticated;
