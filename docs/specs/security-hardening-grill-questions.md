# Security hardening: grill questions

Skeptic questions and the product owner / architect answers (no human was available, so one agent played both roles). Each answer is grounded in the code at the time of writing.

## Q1 - Why not a strict nonce-based CSP?

A nonce needs per-request rendering through `proxy.ts`. Marketing pages are static today, and a nonce would force them dynamic, which hurts the performance pass (P-11) and the CDN. The only inline script of ours is the theme bootstrap in `src/app/layout.tsx`; Next adds its own inline bootstrap scripts.

Answer: ship a static CSP from `next.config.ts` with `script-src 'self' 'unsafe-inline'`. It is weaker against XSS but still pins `connect-src`, `object-src`, `base-uri`, `form-action` and `frame-ancestors`. Strict nonce/SRI CSP is recorded as a follow-up in `docs/security-review.md`.

## Q2 - Enforced or report-only?

A wrong enforced CSP silently breaks sign-in or Checkout in production, and we have no report collector.

Answer: report-only by default. `CSP_MODE=enforce` flips the same policy to enforcing with no code change. I verified in a headless browser that landing, login, demo and app pages produce no violations under enforce too; the user flips it after watching the browser console on a preview deployment.

## Q3 - What does the policy need to allow for Supabase and Stripe?

Supabase: the browser client talks to `NEXT_PUBLIC_SUPABASE_URL` (REST, auth, realtime websockets). Stripe: `src/app/checkout/route.ts` and the billing portal redirect server-side; there is no Stripe.js and no iframe. Chrome applies `form-action` to redirects that follow a form submission, so the Checkout and portal hosts must be listed in case a button posts a form.

Answer: `connect-src 'self'` plus the origin of `NEXT_PUBLIC_SUPABASE_URL` (http and ws variants). `form-action 'self' https://checkout.stripe.com https://billing.stripe.com`. Nothing Stripe in `script-src`/`frame-src` because nothing loads Stripe.js; if it is added later, the review doc says to extend the policy.

## Q4 - Does the allowlist cope with different Supabase URLs per environment?

Answer: the header is built from `process.env.NEXT_PUBLIC_SUPABASE_URL` in `next.config.ts` through a pure function (`src/lib/security-headers.ts`) that is unit tested. A missing or invalid URL falls back to `https://*.supabase.co wss://*.supabase.co`.

## Q5 - Is clickjacking covered, given `frame-ancestors` is ignored in report-only?

Answer: send `X-Frame-Options: DENY` always (enforced) plus `frame-ancestors 'none'` in the CSP. The product has no embeds.

## Q6 - HSTS: does it brick local dev or previews?

Browsers ignore HSTS over http on localhost; Vercel previews are https. But `includeSubDomains; preload` is a one-way door for the whole domain.

Answer: `max-age=63072000; includeSubDomains` without `preload`, production only. Preload is listed in the review as a later, deliberate choice once the subdomain plan (P-13) is final.

## Q7 - What does the RLS audit prove, and how does it stay true as the schema grows?

A hard-coded table list rots; the schema already grew twice (profiles, stripe_events, `is_demo`).

Answer: `supabase/tests/rls-audit.test.ts` queries the catalog (`pg_class`, `pg_policies`, `information_schema`) and asserts, for every ordinary table in `public`: RLS is enabled; `anon` has no privileges; `authenticated` has no write privilege on tables with no user write policy; every table with the owner `for all` policy also has the three restrictive demo read-only policies (covers demo PR #32); no policy targets `anon`/`public`; and no function in `public` is executable by `anon`/`public`. A new table fails the test until it is consciously handled.

## Q8 - Are the privileged secrets really confined to the server?

`SUPABASE_SECRET_KEY` is read in `src/lib/supabase/admin.ts` (`server-only`) and in `scripts/` (Node, not bundled). `STRIPE_SECRET_KEY` in `src/lib/stripe/client.ts` (`server-only`). `STRIPE_WEBHOOK_SECRET` in a route handler; `DEMO_USER_PASSWORD` in `src/lib/demo/client.ts`.

Answer: `scripts/check-secrets.mjs`, run in `pnpm check` and CI, asserts: (a) every file under `src/` reading a server secret env var imports `server-only` or is a route handler (`route.ts`); (b) no `NEXT_PUBLIC_` name in `src/` or `.env.example` looks like a secret; (c) no `"use client"` file reads a server secret. The rule logic is a pure module with unit tests on fixtures.

## Q9 - Is webhook signature rejection really tested?

Answer: audit `src/lib/stripe/verify.test.ts` and add only the missing cases (missing header, wrong secret, tampered body, stale timestamp).

## Q10 - Which columns get length limits, and what number?

Free text fields have no bound, so one user can store megabytes and bloat `tsvector` indexes (tsvector errors above 1 MB, which would turn a long paste into a confusing 500).

Answer: one migration with named `check` constraints and generous limits: names/titles 200, urls 2048, short labels (`language`, `section`) 100, prose fields 20,000, `code` 100,000. Constraints are added `not valid` then `validate`d in the same migration so legacy rows are caught loudly at deploy time. The limits live in `src/lib/limits.ts`, mirrored by the SQL, with a drift test.

## Q11 - How does the user see a violation, rather than a raw Postgres error?

Answer: a shared `friendlyDbError` maps SQLSTATE `23514` to "That text is too long." and is used where actions currently pass `error.message` through. Action edits stay at one call site each, to limit conflicts with #32 and P-07. No client-side counters in this package.

## Q12 - Is the bulk import a bypass?

Answer: it writes through the user-scoped client, so the DB constraints bind it. Also cap the raw import string (1 MB) before parsing to bound CPU.

## Q13 - Rate limiting?

Answer: out of scope for code (Supabase Auth limits, CAPTCHA and the Vercel firewall are dashboard settings, already leftovers for the user). The review doc lists them.

## Q14 - What about the `/demo` route and cookie?

Answer: the cookie `ll_demo` is only a flag; read-only is enforced by RLS, which the audit covers and `demo-readonly.test.ts` proves behaviourally. `DEMO_USER_PASSWORD` is server-only and covered by the secret check.
