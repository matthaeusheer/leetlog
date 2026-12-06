// The Assessment worker (ADR 0023): one run is one tick for each configured environment.
// Run by leetlog-assessment.timer every minute; see README.md. Logs ids and outcomes only,
// never a snapshot, a report, an email or a stack trace. Exits non-zero only when an
// environment could not be reached or written (a failed Assessment is a normal outcome).
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { REPORT_JSON_SCHEMA } from "../../src/lib/assessment/report";
import { readConfig } from "./config";
import { pgAssessmentDb } from "./db";
import { tick } from "./pipeline";
import { claudeRunner } from "./runner";

/** First line of an error's message, cut short: enough to act on, never a stack trace. */
function short(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split("\n")[0].slice(0, 200);
}

async function main(): Promise<number> {
  let config: ReturnType<typeof readConfig>;
  try {
    config = readConfig(process.env);
  } catch (error) {
    console.error(`config: ${short(error)}`);
    return 2;
  }
  const runModel = claudeRunner({
    command: config.claude,
    promptFile: join(dirname(fileURLToPath(import.meta.url)), "prompt.md"),
    schema: REPORT_JSON_SCHEMA,
    model: config.model,
  });

  let ok = true;
  for (const { name, url } of config.environments) {
    const client = new pg.Client({
      connectionString: url,
      application_name: "leetlog-assessment",
      connectionTimeoutMillis: 15_000,
      statement_timeout: 30_000,
    });
    // A dropped connection while the model runs surfaces on the next query, not as a crash.
    client.on("error", () => {});
    try {
      await client.connect();
      const outcome = await tick({ db: pgAssessmentDb(client), runModel, emails: config.emails });
      const synced = outcome.synced === null ? "allowlist not set" : `${outcome.synced} users`;
      const assessment = outcome.assessment
        ? `${outcome.assessment.id} ${outcome.assessment.status}` +
          (outcome.assessment.status === "failed" ? `: ${outcome.assessment.error}` : "")
        : "no request";
      console.log(`[${name}] ${synced}; ${assessment}`);
    } catch (error) {
      ok = false;
      console.error(`[${name}] error: ${short(error)}`);
    } finally {
      await client.end().catch(() => {});
    }
  }
  return ok ? 0 : 1;
}

process.exitCode = await main();
