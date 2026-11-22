-- ---------------------------------------------------------------------------
-- Length limits on user-written text.
--
-- Without them one account can store megabytes per row, bloating storage and
-- the full-text indexes (a tsvector over 1 MB is an error, so a huge paste
-- would also fail confusingly). Limits are generous: they stop abuse, not
-- real notes. Keep this list in sync with src/lib/limits.ts
-- (src/lib/limits.test.ts fails if they drift).
--
-- Each constraint is added NOT VALID and then validated, so existing rows are
-- checked too and a violation aborts the deploy loudly. Null passes.
-- ---------------------------------------------------------------------------

do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      ('topics',        'name',             200),
      ('problems',      'name',             200),
      ('problems',      'url',              2048),
      ('attempts',      'reflection',       20000),
      ('templates',     'name',             200),
      ('templates',     'signals',          20000),
      ('templates',     'data_structures',  20000),
      ('templates',     'time_complexity',  20000),
      ('templates',     'space_complexity', 20000),
      ('templates',     'variations',       20000),
      ('templates',     'pitfalls',         20000),
      ('code_examples', 'title',            200),
      ('code_examples', 'language',         100),
      ('code_examples', 'code',             100000),
      ('patterns',      'title',            200),
      ('patterns',      'section',          200),
      ('patterns',      'rule',             20000),
      ('patterns',      'why',              20000),
      ('patterns',      'example',          20000),
      ('patterns',      'trap',             20000)
    ) as limits (table_name, column_name, max_length)
  loop
    execute format(
      'alter table public.%I add constraint %I check (char_length(%I) <= %s) not valid',
      rule.table_name, rule.table_name || '_' || rule.column_name || '_len',
      rule.column_name, rule.max_length);
    execute format(
      'alter table public.%I validate constraint %I',
      rule.table_name, rule.table_name || '_' || rule.column_name || '_len');
  end loop;
end;
$$;
