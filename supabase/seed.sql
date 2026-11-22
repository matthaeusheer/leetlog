-- Local development only. Runs on `supabase db reset` against the local stack
-- (config.toml [db.seed]); `supabase db push` to the hosted project applies
-- migrations only and never runs this file.
--
-- Test personas for the "Dev sign-in" form (NEXT_PUBLIC_DEV_LOGIN=true), one per
-- Plan state. They share the password `leetlog-dev-password`, have no Stripe ids.
--
--   email                Plan             Problems
--   fiona@leetlog.test   Free              8
--   frank@leetlog.test   Free             20  (exactly at the Problem limit)
--   peter@leetlog.test   Pro              35
--   lulu@leetlog.test    Lifetime         35
--   larry@leetlog.test   Free (was Pro)   35  (Lapsed: over the limit)
--   emil@leetlog.test    Free              0  (truly empty: no Problems, templates, patterns)
--
-- Every new user normally gets a sample Problem from the sign-up trigger; the
-- loop below deletes it so the counts above hold. Emil Empty is the way to see
-- the pure empty states; sign up a fresh user to see the first-run sample.
--
-- Keep src/lib/dev-personas.ts in sync with this list.
-- Topics and the (Free) profile row are created per user by the
-- on_auth_user_created trigger.

do $seed$
declare
  persona record;
  uid uuid;
  topic_ids uuid[];
  problem_id uuid;
  n int;
begin
  for persona in
    select * from (values
      ('d0000000-0000-4000-8000-000000000001'::uuid, 'fiona@leetlog.test', 'Fiona Free',    'free',     8),
      ('d0000000-0000-4000-8000-000000000002'::uuid, 'frank@leetlog.test', 'Frank Full',    'free',     20),
      ('d0000000-0000-4000-8000-000000000003'::uuid, 'peter@leetlog.test', 'Peter Pro',     'pro',      35),
      ('d0000000-0000-4000-8000-000000000004'::uuid, 'lulu@leetlog.test',  'Lulu Lifetime', 'lifetime', 35),
      ('d0000000-0000-4000-8000-000000000005'::uuid, 'larry@leetlog.test', 'Larry Lapsed',  'free',     35),
      ('d0000000-0000-4000-8000-000000000006'::uuid, 'emil@leetlog.test',  'Emil Empty',    'free',     0)
    ) as p (id, email, name, plan, problem_count)
  loop
    uid := persona.id;

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      persona.email,
      extensions.crypt('leetlog-dev-password', extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}',
      jsonb_build_object('name', persona.name), now(), now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid, 'email', persona.email, 'email_verified', true),
      'email', now(), now(), now()
    );

    -- Drop the first-run sample Problem (and its Attempt, by cascade).
    delete from public.problems where user_id = uid;

    -- This seed runs as postgres, which the Problem limit trigger exempts
    -- (see migration 20261123000000_problem_limit.sql), so Larry can be Free
    -- with 35 Problems, exactly the state a Lapse produces.

    select array_agg(id order by position) into topic_ids
    from public.topics where user_id = uid;

    for n in 1..persona.problem_count loop
      insert into public.problems (user_id, name, topic_id, difficulty, solved_before)
      values (
        uid,
        'Sample problem ' || n,
        topic_ids[1 + (n % array_length(topic_ids, 1))],
        (array['Easy', 'Medium', 'Hard'])[1 + (n % 3)]::public.difficulty,
        n % 4 = 0
      )
      returning id into problem_id;

      -- Every other Problem has Attempts; every fourth has two.
      if n % 2 = 1 then
        insert into public.attempts (user_id, problem_id, attempted_on, time_taken_min, solved, reflection)
        values (
          uid, problem_id, current_date - (n % 30), 10 + (n % 35),
          (array['Yes', 'With hints', 'With solutions', 'No'])[1 + (n % 4)]::public.solve_status,
          'Seeded attempt for ' || persona.name
        );
        if n % 4 = 1 then
          insert into public.attempts (user_id, problem_id, attempted_on, time_taken_min, solved, redo_on)
          values (uid, problem_id, current_date - (n % 7), 8 + (n % 20), 'Yes', current_date + (n % 14));
        end if;
      end if;
    end loop;

    update public.profiles set plan = persona.plan where user_id = uid;
  end loop;
end
$seed$;
