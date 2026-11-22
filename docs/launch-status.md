# Launch status

Snapshot of the launch work: what is open, in which order to merge it, what is left for you. The checklist itself is [`LAUNCH.md`](LAUNCH.md); the step-by-step production setup is `runbook-launch.md` (arrives with #34). Verify PR state with `gh pr list` before acting; this page is a snapshot.

## 1. Merge order

Merge in this order. After each stack base merges, retarget the stacked PRs to `main` (GitHub retargets automatically when the base branch is deleted on merge; otherwise `gh pr edit <n> --base main`) and rebase.

1. **#32 demo mode** first: #41, #42 and #43 are based on it, and it touches shared files (`proxy.ts`, `route-request.ts`, `(app)/layout.tsx`, `.env.example`, `export.yml`, `database.types.ts`, `LAUNCH.md`).
2. **#35 account deletion**, then **#39 data export** (stacked on #35; retarget to `main` after #35).
3. **#33 open sign-ups** and **#34 preflight + runbook** (small, `.env.example` only).
4. **#36 OG/icons/manifest**, then **#38 SEO**, then **#40 error boundaries + telemetry**.
5. **#37 testimonials guard** (any time; no overlap).
6. **#41 export workflow** and **#43 security headers + RLS audit** (retarget to `main`; apply migrations, see below).
7. **#42 first-run empty states**, then **#44 performance** (stacked on #42).
8. **#45 accessibility** last: it edits shared UI and tokens that #42 and #44 also touch.
9. This docs PR after all of the above; re-check the ticks against what actually merged.

### Conflicts to expect

| Files | PRs | What to do |
|---|---|---|
| `src/proxy.ts` | #32, #36 | Both change the matcher/redirect logic. Rebase #36 after #32, keep both. |
| `src/lib/auth/route-request.ts` (+ test) | #32, #38 | #32 changes the redirect target (`redirectTo` replaces `appUrl`); #38 adds public paths. Rebase #38 and re-run its routeRequest tests. |
| `src/app/layout.tsx` | #38, #40 | Metadata (#38) and error/telemetry wiring (#40). Small hunks. |
| `src/app/(app)/layout.tsx` | #32, #38, #45 | Banner (#32), `noindex` (#38), skip link/`<main>` (#45). |
| `src/app/(app)/account/page.tsx` | #35, #39 | One card each. #39 is stacked on #35, so merge #35 first. |
| `next.config.ts` | #43, #44 | Headers (#43) vs AVIF images (#44). Different blocks. |
| `.env.example` | #32, #33, #34, #40, #43 | Append-only hunks; keep all. |
| `.github/workflows/export.yml` | #32, #41 | #41 is stacked on #32; merge #32 first. |
| `docs/LAUNCH.md` | #32, this PR | #32 edits it too. Rebase this PR after #32, keep the ticks. |
| `src/lib/database.types.ts` | #32 only | Neither migration in #43 changes types. |
| Stacked PRs (#41-#44) | #32 | #32 replaced `appUrl` with `redirectTo` and hardened viewer selection. After #32 merges, rebase each stacked PR and rerun `pnpm check`. |

### Database migrations

Only two PRs add migrations. Timestamps do not collide; apply in timestamp order with `supabase db push` (production) or `supabase migration up` (local):

1. After main today: `20261124000000_stripe_events.sql` (already on main).
2. **#32**: `20261125000000_demo_user.sql`, `20261125000001_demo_readonly.sql`, `20261125000002_demo_fail_closed.sql`.
3. **#43**: `20261126000000_least_privilege.sql`, `20261126000001_text_limits.sql` (needs #32 first: its RLS audit covers the demo policies).

#35, #39 and all others have no migration. Run `pnpm test:db` after applying #43. Take a backup before pushing #43 (it revokes grants and adds length constraints; existing rows longer than the limits would make the constraints fail, so check first).

## 2. PR table

| PR | What | Base | Status / risk |
|---|---|---|---|
| #32 | Demo mode (ships dark) | main | Ready, mergeable. Highest blast radius (auth, RLS, 3 migrations). Needs `docs/runbook-demo.md` steps before enabling. |
| #33 | Open sign-ups, copy only | main | Low. Copy and `.env.example`; Supabase switch is manual. |
| #34 | Preflight script + launch runbook | main | Low. Docs and script. Robots/sitemap checks fail until #38 merges. |
| #35 | Account deletion | main | Medium. Irreversible action; Stripe only unit-tested with fakes. No demo-user guard yet (add after #32). |
| #36 | OG image, icons, manifest | main | Low. Touches `proxy.ts` matcher and one token in `home/page.tsx`. |
| #37 | Testimonials guard | main | Low. Hides placeholders in production; preflight still fails until real quotes land. |
| #38 | SEO | main | Low-medium. Changes public paths in `route-request.ts`. |
| #39 | Data export (JSON, CSV) | #35 | Low. No demo-user guard yet; blocked by #35. |
| #40 | Error boundaries + telemetry seam | main | Low-medium. Runtime error pages not exercised in a browser. |
| #41 | Export workflow to private artifact | #32 | Medium. Workflow not run on GitHub yet; needs `BACKUP_AGE_RECIPIENT` if repo is public. |
| #42 | First-run empty states | #32 | Medium. Shared components; no DB tests or `next build` run. |
| #43 | Security headers + RLS audit | #32 | Medium. Two migrations; CSP is report-only until `CSP_MODE=enforce`. |
| #44 | Performance | #42 | Low-medium. AVIF first-request encode is slow on small hosts, then cached. |
| #45 | Accessibility | main | Medium. Wide-reaching small edits and token changes; merge last. |

## 3. Leftovers for you

Detailed steps are in `docs/runbook-launch.md` (from #34) unless another doc is named.

**Accounts and secrets**

- [ ] Production Supabase project (tier decision, paid recommended), `supabase db push`, keys into Vercel. Runbook section 2 and 3.
- [ ] Staging/preview Supabase project, Preview-scope env vars, auth redirect allowlist (wildcard URLs). Runbook section 10.
- [ ] Domain and DNS: point leetlog.io at Vercel, apex vs `www`, HTTPS, Supabase Site URL and `/auth/callback`. Runbook section 3 and `docs/ops/dns-and-email.md`.
- [ ] Stripe: account, Revolut payout, Pro $5/month and Lifetime $100 prices, customer portal, webhook with the four events, secrets in Vercel. Runbook section 4 and `docs/payments.md`.
- [ ] Google OAuth: publish the consent screen and get verified. Runbook section 5.
- [ ] Transactional email: provider, SPF/DKIM/DMARC, Supabase SMTP, `support@leetlog.io`. Runbook section 6.
- [ ] Open sign-ups: Supabase "Allow new users to sign up" on; unset `ALLOWED_EMAILS` in Vercel; run `docs/ops/beta-users.sql` (#33) to make yourself Lifetime.
- [ ] Demo rollout: set `DEMO_*` env vars, `DEMO_RESET_ENABLED` repo variable, Vercel firewall rule on `/demo`. `docs/runbook-demo.md` (from #32).
- [ ] Backups: enable Supabase backups/PITR; set `BACKUP_AGE_RECIPIENT` (#41); decide whether to purge old `exports/*.csv` from git history. `docs/runbook-ops.md` (from #41).
- [ ] Auth rate limits in Supabase; CAPTCHA only after the login form supports it. Runbook 2.6.
- [ ] Run `pnpm preflight --env-file .env.production.local --url https://leetlog.io --demo <on|off>` until no FAIL. Runbook section 12.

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
- **Preflight**: the `robots.txt` and `sitemap.xml` checks fail until #38 is merged and deployed; the testimonials check fails until real quotes land.
- Demo-user guards are missing in #35 and #39 (account delete and export); add one line each after #32 merges.
