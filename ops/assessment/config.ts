// The worker's settings, from /etc/leetlog-assessment/worker.env (see README.md).
import { parseEmails } from "./pipeline";

export const ENVIRONMENTS = ["TEST", "PROD", "LOCAL"] as const;

export type Config = {
  environments: { name: (typeof ENVIRONMENTS)[number]; url: string }[];
  /** null: ASSESSMENT_EMAILS is not set, so the allowlist is left as last synced. */
  emails: string[] | null;
  model: string | undefined;
  claude: string;
};

/** Throws (naming the key, never a value) when the settings are incomplete. */
export function readConfig(env: Record<string, string | undefined>): Config {
  const names = (env.ASSESSMENT_ENVIRONMENTS ?? "")
    .split(",")
    .map((n) => n.trim().toUpperCase())
    .filter(Boolean);
  if (names.length === 0) throw new Error("ASSESSMENT_ENVIRONMENTS is empty");
  const environments = names.map((name) => {
    if (!(ENVIRONMENTS as readonly string[]).includes(name)) {
      throw new Error(`unknown environment ${name} (use ${ENVIRONMENTS.join(", ")})`);
    }
    const url = env[`ASSESSMENT_${name}_DB_URL`];
    if (!url) throw new Error(`ASSESSMENT_${name}_DB_URL is not set`);
    return { name: name as (typeof ENVIRONMENTS)[number], url };
  });
  return {
    environments,
    emails: parseEmails(env.ASSESSMENT_EMAILS),
    model: env.ASSESSMENT_MODEL || undefined,
    claude: env.ASSESSMENT_CLAUDE || "claude",
  };
}
