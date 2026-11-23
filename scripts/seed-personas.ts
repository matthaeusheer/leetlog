/**
 * Re-seeds the test personas (supabase/seed.sql) on a remote database with a password of your
 * choice. Idempotent: every persona is deleted by its fixed id and created again, so their data
 * is reset; no other user is touched. Plans are set on the profile directly (no Stripe objects).
 *
 *   SUPABASE_DB_URL=... pnpm seed:personas --target test         (dev password, as local)
 *   SUPABASE_DB_URL=... PERSONA_PASSWORD=... pnpm seed:personas --target production
 *
 * Never prints the database URL or the password.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { PERSONA_SEED_PATH } from "./lib/seed/files";
import {
  buildRemotePersonaSql,
  PERSONA_PASSWORD_SETTING,
  type PersonaTarget,
  resolvePersonaPassword,
} from "./lib/seed/remote";

async function main() {
  const { target } = parseArgs({ options: { target: { type: "string" } } }).values;
  if (target !== "test" && target !== "production") {
    throw new Error("--target must be test or production");
  }
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("SUPABASE_DB_URL must be set.");
  const password = resolvePersonaPassword(target as PersonaTarget, process.env.PERSONA_PASSWORD);
  const sql = buildRemotePersonaSql(readFileSync(PERSONA_SEED_PATH, "utf8"));

  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("begin");
    await db.query("select set_config($1, $2, true)", [PERSONA_PASSWORD_SETTING, password]);
    await db.query(sql);
    await db.query("commit");
  } catch (error) {
    await db.query("rollback").catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
  console.log(`Personas re-seeded (${target}).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
