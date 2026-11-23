/**
 * Seeding a hosted database (the Test environment and Production) from the same SQL as local dev,
 * with no Supabase API key: only a database URL. See scripts/seed-personas.ts and seed-demo.ts.
 */
import { DEV_PASSWORD } from "../../../src/lib/dev-personas";

export type PersonaTarget = "test" | "production";

/** Session settings the SQL reads its secrets from (set by the caller, never inlined). */
export const PERSONA_PASSWORD_SETTING = "leetlog.persona_password";
export const DEMO_EMAIL_SETTING = "leetlog.demo_email";
export const DEMO_PASSWORD_SETTING = "leetlog.demo_password";

const GUARD = /do \$guard\$[\s\S]*?\$guard\$;\n/;
const DEV_PASSWORD_LITERAL = `'${DEV_PASSWORD}'`;

/** `supabase/seed.sql` made runnable on a hosted database: no local-only guard, password from a setting. */
export function buildRemotePersonaSql(seed: string): string {
  if (!GUARD.test(seed) || !seed.includes(DEV_PASSWORD_LITERAL)) {
    throw new Error(
      "supabase/seed.sql no longer has the guard and dev password this script expects.",
    );
  }
  return seed
    .replace(GUARD, "")
    .replaceAll(DEV_PASSWORD_LITERAL, `current_setting('${PERSONA_PASSWORD_SETTING}')`);
}

/** Test personas keep the dev password; Production needs its own (never the dev one). */
export function resolvePersonaPassword(target: PersonaTarget, fromEnv: string | undefined): string {
  if (target === "test") return fromEnv || DEV_PASSWORD;
  if (!fromEnv || fromEnv === DEV_PASSWORD) {
    throw new Error("PERSONA_PASSWORD must be set to a real secret for production.");
  }
  return fromEnv;
}

/** Creates or updates the Demo user with SQL only. Reads its email and password from settings. */
export function buildDemoUserSql(): string {
  return `do $demo$
declare
  v_email text := current_setting('${DEMO_EMAIL_SETTING}');
  v_password text := current_setting('${DEMO_PASSWORD_SETTING}');
  v_uid uuid;
begin
  select id into v_uid from auth.users where lower(email) = lower(v_email);
  if v_uid is null then
    v_uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_email, extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', 'Demo'),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_uid, v_uid::text,
      jsonb_build_object('sub', v_uid, 'email', v_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  else
    update auth.users
    set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_uid;
  end if;
  update public.profiles set is_demo = true, plan = 'lifetime' where user_id = v_uid;
  if not found then
    raise exception 'The Demo user has no profile row: is the sign-up trigger installed?';
  end if;
end
$demo$;`;
}
