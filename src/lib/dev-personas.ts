/**
 * Seeded local test users, one per Plan state (see `supabase/seed.sql`; keep in sync).
 * Only the local dev sign-in form uses these (`NEXT_PUBLIC_DEV_LOGIN=true`).
 */
export const DEV_PASSWORD = "leetlog-dev-password";

export const DEV_PERSONAS = [
  { name: "Fiona Free", email: "fiona@leetlog.test", plan: "Free", problems: 9 },
  { name: "Frank Full", email: "frank@leetlog.test", plan: "Free", problems: 20 },
  { name: "Peter Pro", email: "peter@leetlog.test", plan: "Pro", problems: 38 },
  { name: "Lulu Lifetime", email: "lulu@leetlog.test", plan: "Lifetime", problems: 47 },
  { name: "Larry Lapsed", email: "larry@leetlog.test", plan: "Lapsed", problems: 31 },
  { name: "Emil Empty", email: "emil@leetlog.test", plan: "Free", problems: 0 },
] as const;
