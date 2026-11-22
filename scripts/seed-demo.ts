/**
 * Sets up the demo (docs/specs/demo-mode.md): creates the demo auth user from
 * DEMO_USER_EMAIL / DEMO_USER_PASSWORD (idempotent; resets the password to the
 * env value), flags its profile `is_demo` with the Lifetime Plan, installs
 * `public.reset_demo()` from supabase/demo-seed.sql and runs it.
 *
 * Local:      pnpm seed:demo            (DB URL defaults to the local stack)
 * Production: SUPABASE_DB_URL=... pnpm seed:demo   (never print the values)
 */
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { adminClient } from "./lib";

const LOCAL_DB_URL = "postgresql://postgres:postgres@127.0.0.1:55322/postgres";

async function main() {
  const email = process.env.DEMO_USER_EMAIL;
  const password = process.env.DEMO_USER_PASSWORD;
  if (!email || !password) throw new Error("DEMO_USER_EMAIL and DEMO_USER_PASSWORD must be set.");

  const supabase = adminClient();
  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
    if (data.users.length < 200) break;
  }
  if (userId) {
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
    });
    if (error) throw error;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: "Demo" },
    });
    if (error || !data.user) throw error ?? new Error("createUser failed");
    userId = data.user.id;
  }

  const { error: flagError } = await supabase
    .from("profiles")
    .update({ is_demo: true, plan: "lifetime" })
    .eq("user_id", userId);
  if (flagError) throw flagError;

  const db = new Client({ connectionString: process.env.SUPABASE_DB_URL ?? LOCAL_DB_URL });
  await db.connect();
  try {
    await db.query(readFileSync(new URL("../supabase/demo-seed.sql", import.meta.url), "utf8"));
    await db.query("select public.reset_demo()");
  } finally {
    await db.end();
  }
  console.log(`Demo user ready (${email}); demo data reset.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
