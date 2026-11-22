# Launch preflight script and production runbook

## Problem

Going live needs ~22 manual steps in five dashboards plus a handful of mechanical settings that, if wrong, silently lose money or leak a dev backdoor. We want one command that catches the mechanical ones, and one runbook the owner follows top to bottom.

## Deliverables

1. `scripts/lib/preflight.ts`: pure check functions returning `{ id, level: "pass" | "warn" | "fail", message }`. No I/O except an injected `fetch` and file reader.
2. `scripts/launch-preflight.ts` + `pnpm preflight`: CLI. Flags: `--env-file <path>`, `--target production|staging` (default production), `--url <origin>` (remote smoke), `--demo on|off`, `--repo <dir>` (default cwd, for the testimonials check). Prints a table, never values. Exit code 1 if any `fail`, else 0.
3. `docs/runbook-launch.md`: step-by-step checklist (see Tickets).
4. `docs/ops/dns-and-email.md`: DNS record table, SPF/DKIM/DMARC templates, Supabase redirect URL values.
5. `.env.example`: document every variable the code reads (adds `NEXT_PUBLIC_SITE_URL` as required for production, notes on staging); append-only hunks.

## Checks

Env (names only): required `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_LIFETIME`, `NEXT_PUBLIC_SITE_URL`. Forbidden: `NEXT_PUBLIC_DEV_LOGIN` (any value), any `NEXT_PUBLIC_*` name containing SECRET, SERVICE_ROLE or PRIVATE, and `NEXT_PUBLIC_*` names equal to server-only ones. Formats: Supabase URL https and not local; `sb_publishable_`/`sb_secret_` prefixes; `sk_live_` (production) or `sk_test_`/`sk_live_` (staging); `whsec_`; `price_`; the two prices differ. Site URL: https, origin only, not localhost, not `*.vercel.app` in production, warn on `www`. `ALLOWED_EMAILS` set: warn.
Repo: testimonials placeholder marker (heuristic).
Remote (`--url`): see grill Q8.

## Non-goals

No login, no writes, no Stripe/Supabase API calls (no secrets leave the machine), no CI wiring, no automatic ticking of LAUNCH.md.

## Testing

Vitest on the pure checks with table-driven cases, including "output never contains a secret value", and the remote checks with a fake `fetch`.
