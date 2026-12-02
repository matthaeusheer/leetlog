import { normalizeEmail } from "@/lib/auth/email";

/**
 * Seeded local test users, one per Plan state (see `supabase/seed.sql`; keep in sync).
 * Only the local dev sign-in form uses these (`NEXT_PUBLIC_DEV_LOGIN=true`).
 * `displayName` is the Display Name seeded on the profile; `null` means none is seeded,
 * so the default (the email's local part) shows.
 */
export const DEV_PASSWORD = "leetlog-dev-password";

export const DEV_PERSONAS = [
  { name: "Fiona Free", email: "fiona@leetlog.test", plan: "Free", problems: 9, displayName: null },
  {
    name: "Frank Full",
    email: "frank@leetlog.test",
    plan: "Free",
    problems: 20,
    displayName: null,
  },
  {
    name: "Peter Pro",
    email: "peter@leetlog.test",
    plan: "Pro",
    problems: 38,
    displayName: "Peter",
  },
  {
    name: "Lulu Lifetime",
    email: "lulu@leetlog.test",
    plan: "Lifetime",
    problems: 47,
    displayName: "Lulu Lifetime",
  },
  {
    name: "Larry Lapsed",
    email: "larry@leetlog.test",
    plan: "Lapsed",
    problems: 31,
    displayName: "Larry Lapsed",
  },
  { name: "Emil Empty", email: "emil@leetlog.test", plan: "Free", problems: 0, displayName: null },
  {
    name: "Newton New",
    email: "newton@leetlog.test",
    plan: "Free",
    problems: 0,
    displayName: "Newton New",
  },
] as const;

/**
 * Seeded accounts (the Personas, and anything else seeded) sign in with `@leetlog.test`
 * addresses; business numbers leave them out (same rule as `insights.users`).
 */
export function isSeededEmail(email: string | null | undefined): boolean {
  return normalizeEmail(email).endsWith("@leetlog.test");
}
