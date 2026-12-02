# Launch status

Snapshot of the launch work: what is merged, what to apply to production, what is left for you. The checklist itself is [`LAUNCH.md`](LAUNCH.md); the step-by-step production setup is [`runbook-launch.md`](runbook-launch.md).

## 1. State

PRs #32 to #45 are merged. Nothing is open except this docs PR. Verify with `gh pr list` before acting; this page is a snapshot.

All code work is on `main`. What is left is production setup (section 2) and your decisions (section 3).

## 2. Apply to production

### Database migrations

Only two of the merged PRs added migrations. Apply in timestamp order with `supabase db push` (production) or `supabase migration up` (local); try on the Test environment first:

1. `20261125000000_demo_user.sql`, `20261125000001_demo_readonly.sql`, `20261125000002_demo_fail_closed.sql` (#32, demo mode).
2. `20261126000000_least_privilege.sql`, `20261126000001_text_limits.sql` (#43). Take a backup first: it revokes grants and adds length constraints, and existing rows longer than the limits would make the constraints fail, so check first.

Run `pnpm test:db` after applying. Everything else is code or docs only.

### Flags that ship dark

- Demo mode: off until `DEMO_ENABLED=true`; setup in `docs/runbook-demo.md`.
- CSP: report-only until `CSP_MODE=enforce`.
- Telemetry: no-op until a provider is chosen.
- Testimonials: hidden outside `next dev` until real ones are marked `verified`.

Then follow `docs/runbook-launch.md` top to bottom and run `pnpm preflight`.

## 3. Leftovers for you

Detailed steps are in `docs/runbook-launch.md` (from #34) unless another doc is named.

**Accounts and secrets**

- [ ] Production Supabase project (tier decision, paid recommended), `supabase db push`, keys into Vercel. Runbook section 2 and 3.
- [ ] Test Supabase project, Preview-scope env vars, auth redirect allowlist (wildcard URLs). Runbook section 10.
- [ ] Domain and DNS: point leetlog.dev at Vercel, apex vs `www`, HTTPS, Supabase Site URL and `/auth/callback`. Runbook section 3 and `docs/ops/dns-and-email.md`.
- [ ] Stripe: account, Revolut payout, Pro $5/month and Lifetime $100 prices, customer portal, webhook with the four events, secrets in Vercel. Runbook section 4 and `docs/payments.md`.
- [ ] Google OAuth: publish the consent screen and get verified. Runbook section 5.
- [ ] Transactional email (Email code sign-in needs it, Test before the Email code PR merges): Resend + SPF/DKIM/DMARC, Supabase SMTP, code settings and both code templates per project, auth rate limits (server-side calls share one IP), `support@leetlog.dev`. Runbook section 6.
- [ ] Open sign-ups: Supabase "Allow new users to sign up" on; unset `ALLOWED_EMAILS` in Vercel; run `docs/ops/beta-users.sql` (#33) to make yourself Lifetime.
- [ ] Demo rollout: set `DEMO_*` env vars, `DEMO_RESET_ENABLED` repo variable, Vercel firewall rule on `/demo`. `docs/runbook-demo.md` (from #32).
- [ ] Backups: enable Supabase backups/PITR; set `BACKUP_AGE_RECIPIENT` (#41); decide whether to purge old `exports/*.csv` from git history. `docs/runbook-ops.md` (from #41).
- [ ] Auth rate limits in Supabase; CAPTCHA only after the login form supports it. Runbook 2.6.
- [ ] Run `pnpm preflight --env-file .env.production.local --url https://leetlog.dev --demo <on|off>` until no FAIL. Runbook section 12.

**Legal and privacy text**

- [ ] Replace placeholder privacy policy, terms and imprint (`src/app/(marketing)/privacy`, `terms`). Name Supabase, Vercel, Google, Stripe and any analytics tool. Runbook section 7.
- [ ] Sign DPAs with Supabase, Vercel and Stripe. Runbook section 7.
- [ ] Cookie consent: none needed with current cookies; revisit when you pick an analytics tool.
- [ ] Accountant check on EU consumer VAT for digital services. Runbook 4.1.

**Marketing and testimonials**

- [ ] BLOCKER: collect real testimonials with permission, set `verified: true` and delete the `PLACEHOLDERS` marker in `src/features/landing/testimonials-data.ts` (#37). Until then the section stays hidden in production.
- [ ] Demo video: record a short looping muted clip (under 3 MB, 16:9) and hand it over to replace the screenshot.
- [ ] After #36/#38 deploy: check the share card in a social preview tool and `/robots.txt`, `/sitemap.xml`.

**Dashboards and tools**

- [ ] Pick an analytics tool and an error-monitoring tool; add one adapter and one `case` in `src/lib/telemetry/provider.ts` (#40), set `NEXT_PUBLIC_TELEMETRY_PROVIDER`.
- [ ] Flip the CSP from report-only to enforced (`CSP_MODE=enforce`) after watching reports (#43).

**Decisions needed**

- [ ] In-app CSV import and/or seeded example templates for new accounts (asked for by the first-run package, not built; #42).
- [ ] Whether to keep any sign-up gate (recommended: none, Free is capped at 20 Problems).
- [ ] Purge history of `exports/*.csv`: optional, only your own data is in there.

## 4. Known open concerns

- **PostgREST `max_rows=1000`** can truncate list queries (attempts) for large logs. #39 pages its export in 1000-row reads; the rest of the app does not.
- **Landing lamp** costs main-thread time (reported by the performance package; not changed).
- **Contrast**: `gray-9` is about 3.3:1; #45 fixed `gray-10` and the accent/warning tokens, not `gray-9`.
- **CSP** still needs `unsafe-inline` for scripts and styles; report-only by default (#43).
- **Demo errors**: `DemoUnavailableError` is swallowed in some paths instead of showing the "Demo unavailable" page; reported against #32, worth a look before enabling the demo.
- **No in-app CSV import** and no seeded example templates (see decisions).
- **Account deletion (#35)**: Stripe cleanup runs before the user is deleted. If deleting the user then fails, the account survives with its Stripe ids cleared, so a Lifetime user loses the link to their Stripe customer (billing portal, invoices) until you repair it by hand.
- **Deletion vs checkout race**: a checkout completing while the account is being deleted can leave a Stripe payment without an account.
- **Privacy policy** must state that Stripe retains payment records after account deletion.
- **Preflight**: the `robots.txt` and `sitemap.xml` checks need the SEO build deployed (#38 is merged); the testimonials check fails until real quotes land.
- Demo viewer: account deletion is guarded (`requireWritableUser`, fixed on `main` via #34's merge). The export route (#39) has no demo guard; it only returns the shared, read-only demo data, so it is harmless.
