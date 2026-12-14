/**
 * True only on the Test environment, a Vercel *preview* deployment on the
 * Test Supabase project (docs/concepts/environments-and-secrets.md). Production
 * (`VERCEL_ENV=production`), local dev (unset) and anything unexpected read as false, so the Test
 * ribbon can never show on Production.
 *
 * Read on the server only: at build time from the Vercel environment of `vercel build` (set
 * explicitly in deploy-shared.yml), at request time from the Vercel runtime.
 */
export function isTestEnvironment(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}
