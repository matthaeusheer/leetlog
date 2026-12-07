# Launch checklist

What is left before LeetLog is announced at leetlog.dev. Checked against git history and the live Vercel, Supabase and GitHub settings on 2026-12-07. Steps: [`runbook-launch.md`](runbook-launch.md). Terms: [`GLOSSARY.md`](../GLOSSARY.md).

## Left to do

| # | Item | Why it matters | Where |
|---|---|---|---|
| 1 | **Google OAuth: publish the consent screen** (In production; app name, logo, domain, privacy and terms links; verification) | **Blocker.** In Testing mode only listed test users get past Google, whatever the app allows | Runbook 5 |
| 2 | **Publish a Release** | Removing `ALLOWED_EMAILS` takes effect only on the next Production deploy | Runbook 12 |
| 3 | **Stripe live mode** (unless already done): live products, portal, webhook, `sk_live_` keys in Vercel Production | Real payments | Runbook 12.1 |
| 4 | **Clear sandbox Stripe ids in Production**, grant yourself Lifetime | 2 non-persona profiles still carry Stripe ids (owner on Pro); a test id breaks billing on live keys | Runbook 12.1, `docs/ops/beta-users.sql` |
| 5 | **Real testimonials**, `verified: true`, drop the `PLACEHOLDERS` marker | Section stays hidden until then; preflight FAILs. Not a blocker for opening sign-ups | `src/features/landing/testimonials-data.ts` |
| 6 | **Supabase paid tier + backups** | Prod is on the Free plan: no daily backups (0 listed), project can pause. VM pull copy not built | Runbook 2, `runbook-ops.md` |
| 7 | **Transactional email: custom SMTP in Supabase** | Built-in mailer is capped at 2 emails/hour (`rate_limit_email_sent`); matters if email sign-in is used | Runbook 6 |
| 8 | **Abuse limits**: Vercel firewall rule on `/demo`, review Supabase auth rate limits; CAPTCHA off | Open sign-ups and the public demo | Runbook 2.6, `runbook-demo.md` |
| 9 | **CSP enforce** (`CSP_MODE=enforce`) after reading reports | Still report-only on leetlog.dev | `src/lib/security-headers.ts` |
| 10 | **Legal**: imprint (if required in CH), DPAs with Supabase, Vercel, Stripe; accountant check on EU VAT | Compliance | Runbook 7, 4.1 |
| 11 | **Error alerts** | Errors land in `telemetry_events` (Grafana), nothing alerts | `ops/insights/README.md` |
| 12 | Demo video for the landing (short, looping, muted) | Nice to have | – |
| 13 | Run `pnpm preflight --env-file .env.production.local --url https://leetlog.dev --demo on` | Last check; zero FAIL except testimonials | Runbook 12 |

## Done

| Area | What | Where |
|---|---|---|
| Environments | Test at `test.leetlog.dev` (own Supabase project, deploy on merge), Production at `leetlog.dev` (deploy on Release), `www` redirects to apex | `deploy-*.yml`, Vercel domains |
| Auth | Supabase Site URL and redirect URLs for both projects; "Allow new users to sign up" on | Supabase Auth config |
| Open sign-ups | `ALLOWED_EMAILS` removed from Vercel Production (2026-12-07); code keeps it as an emergency stop; preflight PASSes when unset | `docs/security/iam.md` |
| Accounts | Account deletion (#35), data export (#39), first-run empty states (#42), Import from LeetCode/NeetCode (#515–#549), launch library of templates and patterns (#503) | – |
| Payments | Pro $5/month, Lifetime $100, portal, webhooks with replay table, plan per user, limit of 20 Problems on the server, upgrade prompts, tests | `docs/payments.md` |
| Demo | Live (`DEMO_ENABLED=true`), seeded on every Release, nightly reset workflow optional (`DEMO_RESET_ENABLED` unset) | `runbook-demo.md` |
| Content | SEO, `robots.txt` (private by default, so `/demo` is disallowed), sitemap, Open Graph image, icons; invented testimonials hidden in production | #36, #37, #38 |
| Legal | Privacy policy and terms reviewed (2026-11-30); no cookie banner needed (first-party telemetry, no analytics cookies) | `src/app/(marketing)` |
| Operations | Support inbox `support@leetlog.dev` (ImprovMX, Resend); analytics and errors via the `database` telemetry provider, demo sessions skipped; nightly CSV export to git removed | `docs/ops/dns-and-email.md`, `src/lib/telemetry` |
| Quality | Accessibility (#45), performance (#44), security review (#43, #527) | `docs/security-review.md` |
