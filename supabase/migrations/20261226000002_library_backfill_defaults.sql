-- ---------------------------------------------------------------------------
-- Existing accounts made before the Library have the default Hash Map Template and Pattern as
-- plain rows. Mark exactly those as copies of the Library's default items, so the Library shows
-- them as added and adopting does not trip over the name. Only a row whose name AND every text
-- field equal the default text is touched: a copy the user changed is theirs and stays unlinked.
-- Idempotent (only rows without a library_item_id) and additive; each row is logged as a
-- default adoption, which the pace limit does not count.
--
-- A function so the test can run it for its own users only (`only_users`); null means everyone,
-- which is what the call at the end does once, on deploy. Not callable by any API role.
-- ---------------------------------------------------------------------------

create or replace function public.library_backfill_defaults(only_users uuid[] default null)
returns void language plpgsql set search_path = '' as $$
begin
  with matched as (
    update public.templates t
    set library_item_id = i.id, library_version = i.version
    from public.library_items i
    where i.is_default and i.kind = 'template' and t.library_item_id is null
      and (only_users is null or t.user_id = any (only_users))
      and t.name = i.title
      and t.signals is not distinct from i.body ->> 'signals'
      and t.data_structures is not distinct from i.body ->> 'data_structures'
      and t.time_complexity is not distinct from i.body ->> 'time_complexity'
      and t.space_complexity is not distinct from i.body ->> 'space_complexity'
      and t.variations is not distinct from i.body ->> 'variations'
      and t.pitfalls is not distinct from i.body ->> 'pitfalls'
    returning t.user_id, t.id, i.id as item_id, i.version
  )
  insert into public.library_adoptions
    (user_id, library_item_id, library_version, entity_kind, entity_id, unlock_via)
  select user_id, item_id, version, 'template', id, 'default' from matched;

  with matched as (
    update public.patterns p
    set library_item_id = i.id, library_version = i.version
    from public.library_items i
    where i.is_default and i.kind = 'pattern' and p.library_item_id is null
      and (only_users is null or p.user_id = any (only_users))
      and p.title = i.title
      and p.section is not distinct from i.body ->> 'section'
      and p.rule is not distinct from i.body ->> 'rule'
      and p.why is not distinct from i.body ->> 'why'
      and p.example is not distinct from i.body ->> 'example'
      and p.trap is not distinct from i.body ->> 'trap'
    returning p.user_id, p.id, i.id as item_id, i.version
  )
  insert into public.library_adoptions
    (user_id, library_item_id, library_version, entity_kind, entity_id, unlock_via)
  select user_id, item_id, version, 'pattern', id, 'default' from matched;
end;
$$;
revoke execute on function public.library_backfill_defaults(uuid[]) from public, anon, authenticated;

select public.library_backfill_defaults();
