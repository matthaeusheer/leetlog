-- ---------------------------------------------------------------------------
-- Least privilege, found by supabase/tests/rls-audit.test.ts.
--
-- Supabase's default privileges grant the API roles broad rights on every new
-- table and EXECUTE on every new function. The schema comment said "anon gets
-- nothing", but only profiles and stripe_events revoked it. RLS already kept
-- anon out of every row; this removes the grants too, so a forgotten policy
-- can never turn into an exposure:
--   * anon: no table privileges (the app never queries as anon).
--   * authenticated: only select/insert/update/delete, always through RLS.
--     TRUNCATE in particular is not subject to RLS.
--   * functions: not executable by anon/public unless granted explicitly.
-- ---------------------------------------------------------------------------

revoke all on
  public.topics, public.problems, public.attempts, public.templates,
  public.code_examples, public.patterns, public.links
  from anon, authenticated;
grant select, insert, update, delete on
  public.topics, public.problems, public.attempts, public.templates,
  public.code_examples, public.patterns, public.links
  to authenticated, service_role;

-- Future tables and functions created by migrations start closed (each migration
-- then grants exactly what it needs, as the existing ones do).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon;

-- Functions: PUBLIC can execute by default. Close them, then reopen exactly
-- what callers need. The text helpers are used by generated search columns,
-- so every role that writes those tables needs them.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.search(text, int), public.dashboard_stats(), public.due_items(date),
  public.to_prefix_query(text), public.search_text(text), public.headline_text(text),
  public.is_demo()
  to authenticated;
grant execute on function
  public.to_prefix_query(text), public.search_text(text), public.headline_text(text)
  to service_role;
