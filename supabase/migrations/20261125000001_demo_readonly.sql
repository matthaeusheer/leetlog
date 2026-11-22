-- ---------------------------------------------------------------------------
-- Demo mode, part 2: the demo user can read but never write.
--
-- A RESTRICTIVE policy is ANDed with the existing "owner can do everything"
-- policy, so for the demo user every insert, update and delete fails the
-- policy check, whatever the application does. Reads are untouched.
-- This is the authoritative guard; the app's guards only make it friendly.
--
-- profiles has no user write policy at all (and no write grant), so the demo
-- user cannot touch it either. Keep the table list in sync with the RLS loop
-- in 20261120000000_schema.sql; supabase/tests/demo-readonly.test.ts fails
-- if a table with the owner policy lacks the demo policies.
-- ---------------------------------------------------------------------------

do $$
declare
  table_name text;
begin
  foreach table_name in array array['topics','problems','attempts','templates','code_examples','patterns','links']
  loop
    execute format(
      'create policy "demo is read-only (insert)" on public.%I as restrictive
         for insert to authenticated with check (not public.is_demo())',
      table_name);
    execute format(
      'create policy "demo is read-only (update)" on public.%I as restrictive
         for update to authenticated using (not public.is_demo()) with check (not public.is_demo())',
      table_name);
    execute format(
      'create policy "demo is read-only (delete)" on public.%I as restrictive
         for delete to authenticated using (not public.is_demo())',
      table_name);
  end loop;
end;
$$;
