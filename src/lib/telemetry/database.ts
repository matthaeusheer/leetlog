import "server-only";
import type { TablesInsert } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { rowProvider, type TelemetryRow } from "./row";

/** Inserts one row into `public.telemetry_events` with the secret key. Throws on failure. */
export async function insertRow(row: TelemetryRow): Promise<void> {
  const record: TablesInsert<"telemetry_events"> = { ...row };
  const { error } = await createAdminClient().from("telemetry_events").insert(record);
  if (error) throw new Error(`telemetry insert failed: ${error.message}`);
}

/** The server's `database` provider. */
export const databaseProvider = rowProvider(insertRow);
