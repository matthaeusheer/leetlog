import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import type { Database } from "@/lib/database.types";

/**
 * The local Supabase stack the suite runs against. `pnpm e2e` (scripts/e2e.sh) exports these from
 * `supabase status`; nothing here ever points at a hosted project.
 */
export function stackEnv() {
  const env = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    secretKey: process.env.SUPABASE_SECRET_KEY,
    dbUrl: process.env.E2E_DB_URL,
  };
  for (const [name, value] of Object.entries(env)) {
    if (!value) throw new Error(`E2E: ${name} is not set. Run the suite with \`pnpm e2e\`.`);
  }
  const host = new URL(env.url as string).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("E2E: NEXT_PUBLIC_SUPABASE_URL is not the local Supabase stack.");
  }
  return env as { url: string; secretKey: string; dbUrl: string };
}

export function adminClient() {
  const { url, secretKey } = stackEnv();
  return createClient<Database>(url, secretKey, { auth: { persistSession: false } });
}

/** Runs `query` on the local database with a short-lived connection. */
export async function sql<Row extends Record<string, unknown>>(
  query: string,
  params: unknown[] = [],
): Promise<Row[]> {
  const db = new Client({ connectionString: stackEnv().dbUrl });
  await db.connect();
  try {
    return (await db.query<Row>(query, params)).rows;
  } finally {
    await db.end();
  }
}

/** The auth user's id for this address, or null. */
export async function userIdFor(email: string): Promise<string | null> {
  const [row] = await sql<{ id: string }>("select id from auth.users where lower(email) = $1", [
    email.trim().toLowerCase(),
  ]);
  return row?.id ?? null;
}

/** Deletes the auth user with this address (and with it all their rows), if there is one. */
export async function deleteUser(email: string): Promise<void> {
  const id = await userIdFor(email);
  if (!id) return;
  const { error } = await adminClient().auth.admin.deleteUser(id);
  if (error) throw error;
}
