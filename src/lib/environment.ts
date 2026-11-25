/**
 * True only on the Test environment and PR previews: both are Vercel *preview* deployments on the
 * Test Supabase project (docs/concepts/environments-and-secrets.md). Production
 * (`VERCEL_ENV=production`), local dev (unset) and anything unexpected read as false, so the Test
 * badge can never show on Production.
 *
 * Read on the server only: at build time from the Vercel environment of `vercel build` (set
 * explicitly in deploy-shared.yml), at request time from the Vercel runtime.
 */
export function isTestEnvironment(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

/** Height of the strip that holds the Test badge; the root layout exposes it as `--env-badge-h`. */
export const ENV_BADGE_HEIGHT = "1.5rem";
