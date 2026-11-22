# Security hardening: tickets

Thin slices, one commit each, test first where sensible.

1. **Security headers**: `src/lib/security-headers.ts` + unit tests; wire into `next.config.ts`; `CSP_MODE` in `.env.example`. Verify in a browser.
2. **RLS audit test**: `supabase/tests/rls-audit.test.ts` (dynamic, covers the demo policies).
3. **Secret hygiene check**: rules module + tests, `scripts/check-secrets.mjs`, wired into `pnpm check` and CI.
4. **Webhook signature test gaps**: extend `verify.test.ts` where missing.
5. **Text length limits**: migration, `src/lib/limits.ts`, drift test, DB test that over-limit values are rejected.
6. **Friendly limit errors and import cap**: `friendlyDbError`, call sites in actions, import size cap.
7. **Security review doc**: `docs/security-review.md`.
