import { readFileSync, rmSync } from "node:fs";
import { E2E_DEMO_EMAIL } from "./support/accounts";
import { SCREENSHOTS_DIR } from "./support/paths";
import { adminClient, sql, userIdFor } from "./support/stack";

/**
 * Once per run: clears the last run's step screenshots and sets up the suite's own Demo user
 * (password from E2E_DEMO_PASSWORD, which the server gets too), with the Demo data. Like
 * `pnpm seed:demo`, but for this user only: `reset_demo()` without an id would reset the oldest
 * Demo user, which locally is the developer's.
 */
export default async function globalSetup() {
  rmSync(SCREENSHOTS_DIR, { recursive: true, force: true });

  const password = process.env.E2E_DEMO_PASSWORD;
  if (!password)
    throw new Error("E2E: E2E_DEMO_PASSWORD is not set. Run the suite with `pnpm e2e`.");
  const admin = adminClient();
  let id = await userIdFor(E2E_DEMO_EMAIL);
  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, { password, email_confirm: true });
    if (error) throw error;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email: E2E_DEMO_EMAIL,
      password,
      email_confirm: true,
      user_metadata: { name: "Demo" },
    });
    if (error || !data.user) throw error ?? new Error("E2E: creating the Demo user failed");
    id = data.user.id;
  }
  await sql("update public.profiles set is_demo = true, plan = 'lifetime' where user_id = $1", [
    id,
  ]);
  await sql(readFileSync(new URL("../supabase/demo-seed.sql", import.meta.url), "utf8"));
  await sql("select public.reset_demo($1)", [id]);
}
