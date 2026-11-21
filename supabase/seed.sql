-- Local development only (`supabase db reset`). Never runs against the hosted project.
-- Test user for the "Dev sign-in" form (NEXT_PUBLIC_DEV_LOGIN=true):
--   email:    dev@leetlog.test
--   password: leetlog-dev-password
-- Topics are seeded for it by the on_auth_user_created trigger.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  'd0000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'dev@leetlog.test',
  extensions.crypt('leetlog-dev-password', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{"name":"Dev"}', now(), now(),
  '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(),
  'd0000000-0000-4000-8000-000000000001',
  'd0000000-0000-4000-8000-000000000001',
  '{"sub":"d0000000-0000-4000-8000-000000000001","email":"dev@leetlog.test","email_verified":true}',
  'email', now(), now(), now()
);
