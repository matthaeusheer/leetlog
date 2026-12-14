# Security hardening and audit (P-10)

Part of the launch plan (`docs/LAUNCH.md`). Stacked on the demo-mode PR (#32) so the RLS audit covers its policies. Decisions: `security-hardening-grill-questions.md`.

## Goal

Raise the baseline before public sign-ups: browser security headers, automated guards that keep the database and secrets safe as the code grows, and bounded user payloads. Write the findings down for the owner.

## Scope

1. Security headers on every response, built by a pure, tested function `src/lib/security-headers.ts`, applied from `next.config.ts`:
   - `Content-Security-Policy-Report-Only` by default; `Content-Security-Policy` when `CSP_MODE=enforce`.
   - Always enforced: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb disabled).
   - HSTS (2 years, includeSubDomains, no preload) in production only.
   - CSP: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (+ `'unsafe-eval'` in dev) + `https://accounts.google.com/gsi/client`; `style-src 'self' 'unsafe-inline'` + `https://accounts.google.com/gsi/style`; `frame-src https://accounts.google.com/gsi/`; `img-src 'self' data: blob:`; `font-src 'self'`; `media-src 'self'`; `connect-src 'self'` + the Supabase origin (http(s) and ws(s)) + `https://accounts.google.com/gsi/`; `form-action 'self' https://checkout.stripe.com https://billing.stripe.com`; `frame-ancestors 'none'`; `base-uri 'self'`; `object-src 'none'`.
2. RLS audit test (`supabase/tests/rls-audit.test.ts`), dynamic over the catalog.
3. Secret hygiene script `scripts/check-secrets.mjs` (rules in `scripts/lib/secret-rules.mjs`, unit tested), wired into `pnpm check` and CI.
4. Webhook signature tests: fill gaps in `verify.test.ts`.
5. Text length constraints: migration `20261126000000_text_limits.sql`, `src/lib/limits.ts`, drift test, DB test, friendly error mapping in actions, import size cap.
6. `docs/security-review.md`: findings, residual risks, what the owner must do.

## Out of scope

Rate limiting and CAPTCHA (dashboards), nonce-based strict CSP, a CSP reporting endpoint, HSTS preload, type regeneration (constraints do not change generated types).

## Acceptance

- Headers present on `/`, `/login`, an app page and an API route; no CSP violation in the browser console on landing, login, demo and signed-in pages, including under `CSP_MODE=enforce`.
- `pnpm check` and `pnpm test:db` pass; the RLS audit fails on a table without RLS (proved with a scratch table, not committed).
- A 20,001-character reflection is rejected with a friendly message.
