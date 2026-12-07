-- ---------------------------------------------------------------------------
-- A row may point only at rows of its own user (#528, docs/security-review.md).
--
-- Foreign-key checks run without RLS, so a key on the id alone let a user point an Attempt,
-- Problem, Template, Code example or Submission at another user's row: nothing readable came
-- back, but the reference stood, and the Library trigger on Code examples (security definer)
-- then marked the other user's Template as touched. Each reference becomes (user_id, <ref>)
-- against the parent's (user_id, id), so the database refuses it like any missing row.
-- Delete behaviour is unchanged: cascade, or (Topics) set only the reference to null.
--
-- References that cross users can only come from that gap; they are cleared first (a Topic or
-- url reference is dropped, an orphaned Attempt, Code example or Submission deleted).
-- supabase/tests/rls-audit.test.ts fails for any later single-column key between user tables.
-- ---------------------------------------------------------------------------

-- Clear what crosses users.
update public.problems p set topic_id = null
where p.topic_id is not null
  and not exists (select 1 from public.topics t where t.id = p.topic_id and t.user_id = p.user_id);
update public.templates p set topic_id = null
where p.topic_id is not null
  and not exists (select 1 from public.topics t where t.id = p.topic_id and t.user_id = p.user_id);
delete from public.attempts a
where not exists (select 1 from public.problems p where p.id = a.problem_id and p.user_id = a.user_id);
delete from public.code_examples c
where not exists (select 1 from public.templates t where t.id = c.template_id and t.user_id = c.user_id);
delete from public.submissions s
where not exists (select 1 from public.attempts a where a.id = s.attempt_id and a.user_id = s.user_id);

-- Parents: (user_id, id) is unique, so children can reference both.
alter table public.topics add constraint topics_user_id_id_key unique (user_id, id);
alter table public.problems add constraint problems_user_id_id_key unique (user_id, id);
alter table public.templates add constraint templates_user_id_id_key unique (user_id, id);
alter table public.attempts add constraint attempts_user_id_id_key unique (user_id, id);

-- Children: the same names, now with the owner.
alter table public.problems drop constraint problems_topic_id_fkey,
  add constraint problems_topic_id_fkey foreign key (user_id, topic_id)
    references public.topics (user_id, id) on delete set null (topic_id);
alter table public.templates drop constraint templates_topic_id_fkey,
  add constraint templates_topic_id_fkey foreign key (user_id, topic_id)
    references public.topics (user_id, id) on delete set null (topic_id);
alter table public.attempts drop constraint attempts_problem_id_fkey,
  add constraint attempts_problem_id_fkey foreign key (user_id, problem_id)
    references public.problems (user_id, id) on delete cascade;
alter table public.code_examples drop constraint code_examples_template_id_fkey,
  add constraint code_examples_template_id_fkey foreign key (user_id, template_id)
    references public.templates (user_id, id) on delete cascade;
alter table public.submissions drop constraint submissions_attempt_id_fkey,
  add constraint submissions_attempt_id_fkey foreign key (user_id, attempt_id)
    references public.attempts (user_id, id) on delete cascade;

-- A Problem's url is a link in the app: web addresses only (React blocks `javascript:` today;
-- the database should not rely on it). Anything else is dropped; the app derives a LeetCode link.
update public.problems set url = null where url is not null and url !~* '^https?://';
alter table public.problems add constraint problems_url_http check (url ~* '^https?://');
