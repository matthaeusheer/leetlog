// The worker's functions in schema `assessment`, over one pg connection as the worker login.
import type { Client } from "pg";
import type { AssessmentDb, Snapshot } from "./pipeline";

export function pgAssessmentDb(client: Client): AssessmentDb {
  return {
    async syncUsers(emails) {
      const { rows } = await client.query<{ n: number }>(
        "select assessment.sync_users($1::text[]) as n",
        [emails],
      );
      return rows[0].n;
    },
    async claim() {
      const { rows } = await client.query<{ id: string; user_id: string }>(
        "select id, user_id from assessment.claim()",
      );
      return rows[0] ?? null;
    },
    async snapshot(id) {
      const { rows } = await client.query<{ s: Snapshot }>(
        "select assessment.snapshot($1::uuid) as s",
        [id],
      );
      return rows[0].s;
    },
    async complete(id, report, model) {
      await client.query("select assessment.complete($1::uuid, $2::jsonb, $3::text)", [
        id,
        JSON.stringify(report),
        model,
      ]);
    },
    async fail(id, error) {
      await client.query("select assessment.fail($1::uuid, $2::text)", [id, error]);
    },
  };
}
