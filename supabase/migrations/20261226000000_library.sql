-- ---------------------------------------------------------------------------
-- The Library (ADR 0005, ADR 0011, docs/library-design.md).
--
-- A curated, read-only catalog of Templates and Patterns that a user can adopt
-- by copying. The content itself arrives in the next migration
-- (20261226000001_library_content.sql, generated from content/library/*.md).
--
--   library_items      the catalog. Users read the teaser columns only; the body is
--                      handed out by library_item_body() once the item is unlocked.
--   library_recalls    a user's recall answer for an item (one of the two Unlock routes).
--   library_adoptions  the log of adoptions: the pace limit counts it.
--   templates/patterns get library_item_id, library_version, why_note, touched_at.
--
-- No user has a write grant on any library table: every write goes through one of
-- the SECURITY DEFINER functions below, each of which refuses the demo user and
-- filters by auth.uid() itself (a definer function bypasses RLS).
-- ---------------------------------------------------------------------------

create table if not exists public.library_items (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kind             text not null check (kind in ('template', 'pattern')),
  title            text not null,
  summary          text not null check (char_length(summary) <= 120),
  topic            text not null,
  -- Same fields as the templates / patterns columns (see content/library); code is
  -- [{title, language, code}] for templates.
  body             jsonb not null,
  code             jsonb not null default '[]'::jsonb,
  related_leetcode int[] not null default '{}',
  version          int not null check (version >= 1),
  -- The one Template and the one Pattern every new user gets (Default knowledge).
  is_default       boolean not null default false,
  -- Retiring an item hides it; copies already adopted are unaffected.
  published        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index if not exists library_items_one_default_per_kind
  on public.library_items (kind) where is_default;

create table if not exists public.library_recalls (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  library_item_id uuid not null references public.library_items (id) on delete cascade,
  recall_text     text not null check (char_length(recall_text) between 1 and 2000),
  created_at      timestamptz not null default now(),
  primary key (user_id, library_item_id)
);

create table if not exists public.library_adoptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  library_item_id uuid not null references public.library_items (id),
  library_version int not null,
  -- The copy. No foreign key, like links: deleting the copy leaves the log.
  entity_kind     public.entity_kind not null check (entity_kind in ('template', 'pattern')),
  entity_id       uuid not null,
  unlock_via      text not null check (unlock_via in ('attempt', 'recall', 'default')),
  recall_text     text,
  why_note        text check (char_length(why_note) <= 280),
  created_at      timestamptz not null default now(),
  -- Only the default copies (made at sign-up) have no Why note.
  check (unlock_via = 'default' or why_note is not null)
);
create index if not exists library_adoptions_user_idx
  on public.library_adoptions (user_id, created_at desc);

alter table public.templates
  add column if not exists library_item_id uuid references public.library_items (id) on delete set null,
  add column if not exists library_version int,
  add column if not exists why_note text check (char_length(why_note) <= 280),
  add column if not exists touched_at timestamptz;
alter table public.patterns
  add column if not exists library_item_id uuid references public.library_items (id) on delete set null,
  add column if not exists library_version int,
  add column if not exists why_note text check (char_length(why_note) <= 280),
  add column if not exists touched_at timestamptz;

-- ---------------------------------------------------------------------------
-- Access: read-only for users, nothing for anon.
-- ---------------------------------------------------------------------------

alter table public.library_items enable row level security;
alter table public.library_recalls enable row level security;
alter table public.library_adoptions enable row level security;

drop policy if exists "signed-in users can read published items" on public.library_items;
create policy "signed-in users can read published items" on public.library_items
  for select to authenticated using (published);
drop policy if exists "owner can read own recalls" on public.library_recalls;
create policy "owner can read own recalls" on public.library_recalls
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "owner can read own adoptions" on public.library_adoptions;
create policy "owner can read own adoptions" on public.library_adoptions
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.library_items, public.library_recalls, public.library_adoptions
  from anon, authenticated;
-- The body and code are not selectable: library_item_body() hands them out once unlocked.
grant select (id, slug, kind, title, summary, topic, related_leetcode, version, published, is_default)
  on public.library_items to authenticated;
grant select on public.library_recalls, public.library_adoptions to authenticated;
grant all on public.library_items, public.library_recalls, public.library_adoptions to service_role;

-- ---------------------------------------------------------------------------
-- Text the user typed, as the floors see it: invisible characters dropped, every run of
-- whitespace (tabs, line breaks, no-break spaces) one space, the ends trimmed. src/lib/library/
-- unlock.ts (cleanText) does the same, and library.test.ts holds them to the same cases.
-- ---------------------------------------------------------------------------

create or replace function public.library_clean(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(
    regexp_replace(
      regexp_replace(coalesce(t, ''),
        '[\u200B-\u200F\u2060-\u206F\uFEFF\u3164\u115F\u1160\uFFA0\u2800]', '', 'g'),
      '[\s\u00A0\u2028\u2029]+', ' ', 'g'),
    ' ');
$$;
revoke execute on function public.library_clean(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Unlock: an Attempt on a Problem the item is tied to (matched by LeetCode number),
-- else a recall answer. Internal: the functions below call it.
-- ---------------------------------------------------------------------------

create or replace function public.library_unlock_via(item uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (
      select 1
      from public.library_items i
      join public.problems p on p.leetcode_number = any (i.related_leetcode)
      join public.attempts a on a.problem_id = p.id
      where i.id = item
        and p.user_id = (select auth.uid())
        and a.user_id = (select auth.uid())
    ) then 'attempt'
    when exists (
      select 1 from public.library_recalls r
      where r.library_item_id = item and r.user_id = (select auth.uid())
    ) then 'recall'
  end;
$$;
revoke execute on function public.library_unlock_via(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The body of an item: only once it is unlocked (or already adopted).
-- ---------------------------------------------------------------------------

create or replace function public.library_item_body(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  item public.library_items;
begin
  if (select auth.uid()) is null then return null; end if;
  select * into item from public.library_items where slug = p_slug and published;
  if not found then return null; end if;
  -- Unlocked, or already theirs (adopted, or the default copy of an older account).
  if public.library_unlock_via(item.id) is null and not exists (
    select 1 from public.library_adoptions
    where user_id = (select auth.uid()) and library_item_id = item.id
  ) and not exists (
    select 1 from public.templates where user_id = (select auth.uid()) and library_item_id = item.id
    union all
    select 1 from public.patterns where user_id = (select auth.uid()) and library_item_id = item.id
  ) then
    return null;
  end if;
  return jsonb_build_object('body', item.body, 'code', item.code, 'version', item.version);
end;
$$;
revoke execute on function public.library_item_body(text) from public, anon;
grant execute on function public.library_item_body(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Unlock by recall: the user writes from memory when they would use the idea.
-- ---------------------------------------------------------------------------

create or replace function public.library_record_recall(p_slug text, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  item_id uuid;
  trimmed text := public.library_clean(p_text);
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if public.is_demo() then raise exception 'library_demo' using errcode = '42501'; end if;
  select id into item_id from public.library_items where slug = p_slug and published;
  if item_id is null then raise exception 'library_missing' using errcode = 'P0002'; end if;
  -- A nudge against "aaaa", not a grader: enough characters and three words of two or more.
  if char_length(trimmed) < 20 or char_length(trimmed) > 2000 or (
    select count(*) from unnest(string_to_array(trimmed, ' ')) w where char_length(w) >= 2
  ) < 3 then
    raise exception 'library_recall' using errcode = 'P0001';
  end if;
  insert into public.library_recalls (user_id, library_item_id, recall_text)
  values (uid, item_id, trimmed)
  on conflict (user_id, library_item_id) do update set recall_text = excluded.recall_text;
end;
$$;
revoke execute on function public.library_record_recall(text, text) from public, anon;
grant execute on function public.library_record_recall(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- The copy itself, shared by Adoption and by the default knowledge of a new user:
-- one source of truth for what a Library item turns into. Internal.
-- ---------------------------------------------------------------------------

create or replace function public.library_copy_item(target_user uuid, item_id uuid, p_why text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  item public.library_items;
  topic_row uuid;
  new_id uuid;
begin
  select * into item from public.library_items where id = item_id;
  if not found then return null; end if;

  -- The user's Topic of that name; created at the end of their list when missing.
  select id into topic_row from public.topics where user_id = target_user and name = item.topic;
  if topic_row is null then
    insert into public.topics (user_id, name, position)
    values (
      target_user, item.topic,
      coalesce((select max(position) from public.topics where user_id = target_user), 0) + 1
    )
    returning id into topic_row;
  end if;

  -- The copy's own examples are not an edit by the user (see the touch triggers).
  perform set_config('leetlog.library_copy', '1', true);
  if item.kind = 'template' then
    insert into public.templates
      (user_id, name, topic_id, signals, data_structures, time_complexity, space_complexity,
       variations, pitfalls, library_item_id, library_version, why_note)
    values (
      target_user, item.title, topic_row,
      item.body ->> 'signals', item.body ->> 'data_structures', item.body ->> 'time_complexity',
      item.body ->> 'space_complexity', item.body ->> 'variations', item.body ->> 'pitfalls',
      item.id, item.version, p_why
    )
    returning id into new_id;
    insert into public.code_examples (user_id, template_id, title, language, code, position)
    select target_user, new_id, e.value ->> 'title', coalesce(e.value ->> 'language', 'python'),
           e.value ->> 'code', (e.ordinality - 1)::int
    from jsonb_array_elements(item.code) with ordinality as e;
  else
    insert into public.patterns
      (user_id, title, section, rule, why, example, trap, library_item_id, library_version, why_note)
    values (
      target_user, item.title, item.body ->> 'section', item.body ->> 'rule', item.body ->> 'why',
      item.body ->> 'example', item.body ->> 'trap', item.id, item.version, p_why
    )
    returning id into new_id;
    -- A Pattern lives in its Topic's section through a link.
    insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
    values (target_user, 'pattern', new_id, 'topic', topic_row);
  end if;
  perform set_config('leetlog.library_copy', '', true);
  return new_id;
end;
$$;
revoke execute on function public.library_copy_item(uuid, uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Adoption: one transaction that checks the Unlock, the Why note and the pace limit,
-- copies the item, links it to the chosen Problems and logs it. Serialised per user,
-- so two requests at once cannot pass the limit together.
-- ---------------------------------------------------------------------------

create or replace function public.adopt_library_item(
  p_slug text, p_why text, p_problem_ids uuid[] default '{}'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  item public.library_items;
  via text;
  why text := public.library_clean(p_why);
  recall text;
  new_id uuid;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if public.is_demo() then raise exception 'library_demo' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('library_adopt:' || uid::text, 0));

  select * into item from public.library_items where slug = p_slug and published;
  if not found then raise exception 'library_missing' using errcode = 'P0002'; end if;

  via := public.library_unlock_via(item.id);
  if via is null then raise exception 'library_locked' using errcode = 'P0001'; end if;
  if char_length(why) < 1 or char_length(why) > 280 then
    raise exception 'library_why' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.templates where user_id = uid and library_item_id = item.id
    union all
    select 1 from public.patterns where user_id = uid and library_item_id = item.id
  ) then
    raise exception 'library_added' using errcode = 'P0001';
  end if;
  -- 3 per rolling 7 days; the default Hash Map copies at sign-up do not count.
  if (select count(*) from public.library_adoptions
      where user_id = uid and unlock_via <> 'default' and created_at > now() - interval '7 days') >= 3 then
    raise exception 'library_limit' using errcode = 'P0001';
  end if;

  begin
    new_id := public.library_copy_item(uid, item.id, why);
  exception when unique_violation then
    raise exception 'library_name_taken' using errcode = 'P0001';
  end;

  if via = 'recall' then
    select r.recall_text into recall from public.library_recalls r
    where r.user_id = uid and r.library_item_id = item.id;
  end if;
  insert into public.library_adoptions
    (user_id, library_item_id, library_version, entity_kind, entity_id, unlock_via, recall_text, why_note)
  values (uid, item.id, item.version, item.kind::public.entity_kind, new_id, via, recall, why);

  -- Links to the user's own Problems (the ones that unlocked it, pre-selected by the page).
  if cardinality(coalesce(p_problem_ids, '{}')) > 0 then
    insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
    select uid, item.kind::public.entity_kind, new_id, 'problem', p.id
    from public.problems p
    where p.user_id = uid and p.id = any (p_problem_ids)
    limit 20
    on conflict do nothing;
  end if;

  return jsonb_build_object('kind', item.kind, 'id', new_id);
end;
$$;
revoke execute on function public.adopt_library_item(text, text, uuid[]) from public, anon;
grant execute on function public.adopt_library_item(text, text, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Default knowledge now comes from the Library's default items: the same copy as an
-- Adoption, so the default Hash Map cannot drift from the Library. Same shape as
-- before (20261205): one Template with its example, one Pattern, linked to each other
-- and the Pattern to its Topic. A fresh DB has the items from the next migration; a
-- missing item means no default knowledge (a warning), never a failed sign-up.
-- ---------------------------------------------------------------------------

create or replace function public.seed_default_knowledge_for_user(target_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  template_item public.library_items;
  pattern_item public.library_items;
  new_template uuid;
  new_pattern uuid;
begin
  select * into template_item from public.library_items where is_default and kind = 'template';
  select * into pattern_item from public.library_items where is_default and kind = 'pattern';
  if template_item.id is null or pattern_item.id is null then
    raise warning 'library default items are missing: no default knowledge for %', target_user;
    return;
  end if;

  new_template := public.library_copy_item(target_user, template_item.id, null);
  new_pattern := public.library_copy_item(target_user, pattern_item.id, null);
  insert into public.library_adoptions
    (user_id, library_item_id, library_version, entity_kind, entity_id, unlock_via)
  values
    (target_user, template_item.id, template_item.version, 'template', new_template, 'default'),
    (target_user, pattern_item.id, pattern_item.version, 'pattern', new_pattern, 'default');

  -- The links trigger normalises the order of each pair.
  insert into public.links (user_id, a_kind, a_id, b_kind, b_id)
  values (target_user, 'pattern', new_pattern, 'template', new_template);
end;
$$;
revoke execute on function public.seed_default_knowledge_for_user(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- "Untouched": a copy counts as the user's own once they change it. The Template or
-- Pattern row compares its text; an edit of a code example touches its Template.
-- ---------------------------------------------------------------------------

create or replace function public.library_touch_on_edit() returns trigger
language plpgsql as $$
declare
  changed boolean;
begin
  if tg_table_name = 'templates' then
    changed := (new.name, new.topic_id, new.signals, new.data_structures, new.time_complexity,
                new.space_complexity, new.variations, new.pitfalls)
      is distinct from (old.name, old.topic_id, old.signals, old.data_structures, old.time_complexity,
                old.space_complexity, old.variations, old.pitfalls);
  else
    changed := (new.title, new.section, new.rule, new.why, new.example, new.trap)
      is distinct from (old.title, old.section, old.rule, old.why, old.example, old.trap);
  end if;
  if changed and old.library_item_id is not null and old.touched_at is null then
    new.touched_at := now();
  end if;
  -- Marking a copy touched (from an example edit) is not a new version of the row: the
  -- Editor's optimistic check compares updated_at.
  if not changed and new.touched_at is distinct from old.touched_at then
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;
-- The name sorts after the updated_at trigger, so it can undo that bump.
create or replace trigger templates_zz_library_touch before update on public.templates
  for each row execute function public.library_touch_on_edit();
create or replace trigger patterns_zz_library_touch before update on public.patterns
  for each row execute function public.library_touch_on_edit();

create or replace function public.library_touch_template_of_example() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('leetlog.library_copy', true), '') = '1' then return null; end if;
  update public.templates set touched_at = now()
  where id = coalesce(new.template_id, old.template_id)
    and library_item_id is not null and touched_at is null;
  return null;
end;
$$;
revoke execute on function public.library_touch_template_of_example() from public, anon, authenticated;
create or replace trigger code_examples_library_touch_insert after insert on public.code_examples
  for each row execute function public.library_touch_template_of_example();
create or replace trigger code_examples_library_touch_delete after delete on public.code_examples
  for each row execute function public.library_touch_template_of_example();
create or replace trigger code_examples_library_touch_update after update on public.code_examples
  for each row
  when (old.title is distinct from new.title or old.language is distinct from new.language
        or old.code is distinct from new.code or old.position is distinct from new.position)
  execute function public.library_touch_template_of_example();

revoke execute on function public.library_touch_on_edit() from public, anon, authenticated;
