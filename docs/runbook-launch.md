# Production launch runbook

Everything only you can do, in the order it has to happen. Tick the boxes here as you go; `docs/LAUNCH.md` stays the overall checklist (the item name is given in _italics_ after each step so you can find it there). Terms follow [`GLOSSARY.md`](../GLOSSARY.md).

Dashboards change their labels now and then: steps name the page and the setting, not exact click paths.

**Before you start**

- Items marked **(needs PR)** depend on code that may not be merged yet. Check that the PR is merged before the step.
- Never paste a secret into chat, a PR or the repo. Secrets go only into Vercel, Supabase or GitHub secrets.
- Run the preflight whenever the runbook says so. It prints only variable names and PASS/WARN/FAIL, never values:

  ```sh
  pnpm preflight --env-file .env.production.local            # env only
  pnpm preflight --env-file .env.production.local --url https://leetlog.io --demo off
  pnpm preflight --target staging --url https://<your-staging-url>
  ```

  `--env-file` can be a file made with `vercel env pull .env.production.local --environment=production`. Variables marked Sensitive in Vercel are not returned by `env pull`; add those lines (for example `SUPABASE_SECRET_KEY`) to the file by hand. Delete the file afterwards. Exit code 1 means something must be fixed.

**The order in one glance:** 1 Accounts and decisions, 2 Production database, 3 Domain and Vercel, 4 Stripe, 5 Google sign-in, 6 Email, 7 Legal and processors, 8 Monitoring and backups, 9 Content blockers, 10 Staging and previews, 11 Demo mode, 12 Go-live, 13 Rollback.

---

## 1. Decisions to make first (5 minutes)

- [ ] **Domain choice**: apex `leetlog.io` or `www.leetlog.io`? Recommended: apex, with `www` redirecting to it. Everything below assumes apex; the value is `NEXT_PUBLIC_SITE_URL`. _Domain and DNS_
- [ ] **Sign-up gate**: recommended is no gate (`ALLOWED_EMAILS` empty = anyone can sign in; Free is capped at 20 Problems and Stripe charges are the friction). If you want a gate, keep `ALLOWED_EMAILS` set and say who may sign in. Rate limits and CAPTCHA (step 2.6) are the abuse defence. _Open sign-ups_
- [ ] **Supabase tier**: the free tier pauses inactive projects and has no backups. Recommended: Pro (about $25/month) for production. _Production Supabase, Backups_
- [ ] **Analytics and error tools**: pick them now (steps 8.2 and 8.3); the app works without them.

## 2. Production Supabase

**2.1 Create the project** _Production Supabase_

- [ ] Create a new Supabase project dedicated to production (not the one you develop against). Pick the region closest to your users and a strong database password; store it in your password manager.
- [ ] Choose the tier you decided on in step 1.

**2.2 Apply the migrations**

Install the Supabase CLI (`supabase --version` works inside `devbox shell`), then, from the repo root:

```sh
supabase login
supabase link --project-ref <production-project-ref>
supabase db push --dry-run     # shows the migrations that would run
supabase db push               # applies them
```

- [ ] `supabase db push` finished without errors.
- [ ] In the dashboard Table Editor, `profiles`, `problems`, `stripe_events` etc. exist and every table shows RLS enabled.

> Migrations are forward-only. Take a backup (step 8.1) before any later `db push` that drops or rewrites data.

**2.3 Collect the keys** (Project Settings, API keys)

- [ ] `NEXT_PUBLIC_SUPABASE_URL` (`https://<ref>.supabase.co`)
- [ ] `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
- [ ] `SUPABASE_SECRET_KEY` (`sb_secret_...`): server-only; never set it with a `NEXT_PUBLIC_` prefix.

**2.4 Auth URL configuration** (Authentication, URL Configuration) _Site URL; Preview auth redirects_

- [ ] **Site URL**: `https://leetlog.io`
- [ ] **Redirect URLs**: add `https://leetlog.io/auth/callback`. (The app builds the callback from the request origin, so every origin you want to sign in from must be listed.) If a redirect URL is missing, Supabase ignores `redirectTo` and sends the OAuth `code` to the Site URL; the proxy forwards a stray `code` on `/`, `/home` or `/login` to `/auth/callback`, but fix the allowlist anyway (the callback URL carries `?next=…`, so use a glob such as `https://leetlog.io/auth/callback**`, and test one Google sign-in).

**2.5 Sign-ups** _Open sign-ups_

- [ ] Authentication, Sign In / Providers: **Allow new users to sign up** is on.
- [ ] Email provider: if you only want Google sign-in, disable the email provider (the login page only offers Google).

**2.6 Rate limits and CAPTCHA** _Rate limiting / abuse_

- [ ] Authentication, Rate Limits: review the defaults for sign-ins and token refresh; lower them if they look generous for a small app.
- [ ] Authentication, Attack Protection: turn on CAPTCHA (hCaptcha or Cloudflare Turnstile) **only** after the login form supports it. The login form has no CAPTCHA widget yet, so enabling it now would lock everyone out. Leave it off and treat it as a follow-up.

**2.7 Beta users and yourself** _Beta users_

Existing accounts stay on Free. Sign in once on production with your own account, then in the SQL editor:

```sql
-- (docs/ops/beta-users.sql arrives with the open-sign-ups PR and has the same statement)
update public.profiles
set plan = 'lifetime'
where user_id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');
```

- [ ] You see "Lifetime" on `/account`. 

## 3. Domain, Vercel and environment variables

**3.1 Domain and HTTPS** _Domain and DNS_

- [ ] Add `leetlog.io` and `www.leetlog.io` in Vercel (Project, Settings, Domains). Mark `leetlog.io` as primary; Vercel then redirects `www` to it (308).
- [ ] Add the DNS records Vercel shows at your registrar (typically `A 76.76.21.21` for the apex and `CNAME cname.vercel-dns.com` for `www`; use the values Vercel displays, they win). See `docs/ops/dns-and-email.md`.
- [ ] Wait for the certificate (Vercel shows "Valid Configuration"). Vercel redirects http to https by itself.
- [ ] `curl -sI http://leetlog.io/home` answers a 308 to `https://leetlog.io/home`; `curl -sI https://www.leetlog.io/home` answers a redirect to the apex.

**3.2 Environment variables** _Production env vars_

Set these in Vercel, Project, Settings, Environment Variables, **Production** scope only:

| Variable | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | from 2.3 | public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from 2.3 | public |
| `SUPABASE_SECRET_KEY` | from 2.3 | secret |
| `NEXT_PUBLIC_SITE_URL` | `https://leetlog.io` | bare origin, no trailing slash |
| `STRIPE_SECRET_KEY` | `sk_live_...` (step 4) | secret |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (step 4.3) | secret |
| `STRIPE_PRICE_PRO` | `price_...` (step 4.2) | |
| `STRIPE_PRICE_LIFETIME` | `price_...` (step 4.2) | |
| `ALLOWED_EMAILS` | leave **unset** for open sign-ups | |
| `NEXT_PUBLIC_DEV_LOGIN` | **never set** | it shows the dev sign-in form |

- [ ] Redeploy after changing variables (`NEXT_PUBLIC_*` values are baked in at build time).
- [ ] Run `pnpm preflight --env-file .env.production.local` and fix every FAIL. (It will fail on Stripe until step 4 is done, and on the testimonials until step 9.)

## 4. Stripe

Payments are built and tested in test mode (see `docs/payments.md`). Do the whole of this section first in test mode with `sk_test_` keys, buy once with card `4242 4242 4242 4242` on a preview or staging deploy, then repeat with live objects.

**4.1 Account** _Stripe account_

- [ ] Create the Stripe account, fill in the business details and add the Revolut account for payouts.
- [ ] Do **not** enable Stripe Tax for now (Swiss seller below the VAT threshold). **Ask an accountant about EU consumer VAT on digital services before launch**: it has no threshold for non-EU sellers.
- [ ] Settings, Public details: statement descriptor `LEETLOG` and the support email.

**4.2 Products and prices** _Pro subscription; Lifetime one-time payment_

- [ ] Product "LeetLog Pro": recurring price **$5.00 / month**. Copy the price id into `STRIPE_PRICE_PRO`.
- [ ] Product "LeetLog Lifetime": **one-time** price **$100.00**. Copy the price id into `STRIPE_PRICE_LIFETIME`.
- [ ] Customer portal (Settings, Billing, Customer portal): enable cancel subscription, update payment method and invoice history. _Customer portal_
- [ ] 14-day refunds are handled by hand in the Stripe dashboard (Payments, Refund).

**4.3 Webhook endpoint** _Webhooks_

- [ ] Developers, Webhooks, Add endpoint: URL `https://leetlog.io/api/stripe/webhook`
- [ ] Select exactly these four events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
- [ ] Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` and redeploy.
- [ ] Verify: `curl -s -o /dev/null -w "%{http_code}\n" -X POST https://leetlog.io/api/stripe/webhook` prints `400` (unsigned requests are rejected, proving the route is deployed).

**4.4 Live-mode check**

- [ ] With the live keys, buy Pro with your own card (or a 100% coupon), confirm `/account` shows Pro, open the billing portal, cancel, refund yourself in the dashboard.
- [ ] Stripe, Developers, Webhooks shows the deliveries as `200`.

## 5. Google sign-in _Google OAuth out of testing mode_

Sign-in goes through Supabase's Google provider (`provider: "google"`).

- [ ] Google Cloud Console, APIs and Services, OAuth consent screen: User type **External**.
- [ ] App name `LeetLog`, support email `support@leetlog.io`, app logo (120x120 PNG of the "L" mark; use `src/app/icon.svg` exported, or the generated icon once the icons PR is merged), app home page `https://leetlog.io`, privacy policy `https://leetlog.io/privacy`, terms `https://leetlog.io/terms`.
- [ ] Authorized domains: `leetlog.io` (verify it in Google Search Console first).
- [ ] Scopes: only `openid`, `email`, `profile` (non-sensitive, so verification is quick).
- [ ] Credentials: OAuth client (Web application). Authorized redirect URI: `https://<production-project-ref>.supabase.co/auth/v1/callback`. Put client id and secret into Supabase, Authentication, Providers, Google.
- [ ] Click **Publish app** (move from Testing to In production) and submit for verification if Google asks. Until then, only test users can sign in.
- [ ] Verify on production: signing in with a Google account that is not a test user works.

## 6. Email _Transactional email_

Supabase's built-in mailer is rate-limited and meant for testing; configure your own SMTP before launch. The templates and records are in `docs/ops/dns-and-email.md`.

- [ ] Choose a provider (Resend, Postmark or Amazon SES) and add `leetlog.io` as a sending domain.
- [ ] Add the SPF, DKIM and DMARC records at your DNS host (see the template in `docs/ops/dns-and-email.md`); wait until the provider shows "verified".
- [ ] Supabase, Authentication, SMTP Settings: sender `noreply@leetlog.io`, name `LeetLog`, plus the provider's SMTP host, port, user and password.
- [ ] **Support inbox** _Support inbox_: create `support@leetlog.io` (mailbox or forward to your own address); send it a test mail. The login and legal pages already show this address.

## 7. Legal and processors

- [ ] **Privacy policy, Terms, Imprint** _Privacy policy; Terms of service; Imprint_: replace the placeholder text in `src/app/(marketing)/privacy/page.tsx` and `terms/page.tsx` (Plans, refunds, cancellation; a postal address if your jurisdiction requires an imprint). Have a lawyer or a trusted template review them.
- [ ] Processors found in the code, to name in the privacy policy: **Supabase** (database, authentication, hosting of user data), **Vercel** (hosting, request logs), **Google** (sign-in), **Stripe** (payments). Add any analytics or monitoring tool you pick in step 8.
- [ ] Cookies found in the code (re-check if code changes): the Supabase session cookies (strictly necessary), a timezone cookie (`src/components/shell/timezone-cookie.tsx`, functional) and the theme preference in the browser's local storage (functional). Nothing for tracking or advertising, so **no cookie banner is needed** unless the analytics tool you pick sets non-essential cookies. _Cookie consent_
- [ ] **DPAs** _Data processing agreements_: sign or accept the Data Processing Addendum in each dashboard: Supabase (Organization settings, Legal documents), Vercel (Team settings, Legal; the DPA is incorporated into its terms, download the signed copy), Stripe (Settings, Legal; accepted via the Stripe Services Agreement). Keep the PDFs.

## 8. Backups and monitoring

**8.1 Backups** _Backups_

- [ ] Supabase, Database, Backups: on the Pro tier daily backups are on by default; consider the PITR add-on if you want point-in-time recovery.
- [ ] Take a manual backup before each `supabase db push` after launch (Dashboard backup, or `supabase db dump -f backup.sql` against the linked project).
- [ ] The nightly GitHub export (`.github/workflows/export.yml`) currently commits every user's rows as CSVs into `exports/` in the git repo. **Before opening sign-ups, disable that workflow** (GitHub, Actions, nightly-export, Disable workflow) unless the repo stays private and you accept the privacy impact. A replacement that stores backups outside git is its own package.
- [ ] If `exports/*.csv` already holds real user data, decide whether to purge it from git history (this rewrites history and breaks clones, so back up first):

  ```sh
  git clone --mirror git@github.com:matthaeusheer/leetlog.git leetlog-purge.git && cd leetlog-purge.git
  git filter-repo --invert-paths --path-glob 'exports/*.csv'
  git push --force --mirror
  ```

  Then ask collaborators to re-clone. Only your own data from the single-user phase is in there; if so, purging is optional.

**8.2 Analytics** _Analytics_

- [ ] Pick a privacy-friendly tool (Plausible, Umami, PostHog with cookieless mode). Create the account and give the key to the next package that wires it in. Nothing in the app tracks yet.

**8.3 Error monitoring** _Error monitoring_

- [ ] Pick a tool (Sentry, or Vercel's built-in log drain plus alerts) and create the project/DSN. Until then, check Vercel, Logs, and set a Vercel alert for failed deployments and error spikes.

## 9. Content blockers

- [ ] **BLOCKER: real testimonials** _Replace the invented testimonials_: collect real quotes **with permission** and replace the entries in `src/features/landing/testimonials-data.ts` (the single place content lives, and remove its `PLACEHOLDERS` comment). The preflight fails while the marker is present. If you have none, hide the section instead (the guard package does this by default).
- [ ] **Demo video** _Demo video_: record a short looping, muted video (under 3 MB, 16:9) and send it; it swaps in for the demo screenshot.
- [ ] **SEO, OG image, icons** **(needs PR)** _SEO; Open Graph image; Favicon_: once merged, verify `https://leetlog.io/robots.txt` and `/sitemap.xml` load (the preflight smoke test checks both), and paste `https://leetlog.io` into a social preview checker.

## 10. Staging and preview deployments _Staging / preview environments; Preview auth redirects_

Preview deploys must never touch production data.

- [ ] Create a second Supabase project (free tier is fine), apply the same migrations: `supabase link --project-ref <staging-ref> && supabase db push`.
- [ ] Vercel, Environment Variables: add the staging project's URL and keys, **Preview** scope only (not Production). Use Stripe **test** keys, a test price pair and a separate test webhook endpoint for the staging URL.
- [ ] Set `NEXT_PUBLIC_SITE_URL` for Preview to your staging URL if you have a stable one. Otherwise leave it unset: the app falls back to `VERCEL_URL`.
- [ ] Staging Supabase, Authentication, URL Configuration: Site URL = your staging URL; Redirect URLs add `https://*-<your-vercel-team-slug>.vercel.app/auth/callback` (wildcards are allowed in redirect URLs) and the stable staging URL.
- [ ] Staging Google sign-in: enable the Google provider with the same OAuth client and add the staging project's `https://<staging-ref>.supabase.co/auth/v1/callback` to the client's redirect URIs.
- [ ] Optionally set `ALLOWED_EMAILS` for Preview so strangers cannot sign in to staging.
- [ ] Run `pnpm preflight --target staging --url <staging-url>`.

## 11. Demo mode and extra firewalling **(needs PR #32, demo mode)**

- [ ] Follow `docs/runbook-demo.md` (arrives with that PR) for the demo user, its password and the `DEMO_RESET_ENABLED` GitHub repository variable (Settings, Secrets and variables, Actions, Variables).
- [ ] Vercel, Firewall: add a rate-limit rule for the path `/demo` (for example 20 requests per minute per IP) so the demo cannot be used to hammer the database.
- [ ] Tell the preflight the intent: `--demo on` if the demo should be live, `--demo off` if not.

## 12. Go-live checklist

- [ ] `pnpm preflight --env-file .env.production.local --url https://leetlog.io --demo <on|off>`: zero FAIL. Read the WARNs.
- [ ] Sign up with a fresh Google account on production: you land on the dashboard on Free, see the Problem limit and the upgrade prompts.
- [ ] Start a Pro checkout from `/home` pricing while signed out: you go through sign-in and land in Stripe Checkout (live mode, real price).
- [ ] Confirm `support@leetlog.io` receives mail and the privacy/terms pages show real text.
- [ ] Delete the local `.env.production.local`.
- [ ] Announce.

## 13. Rollback and emergencies

| Problem | Action |
|---|---|
| Bad deploy | Vercel, Deployments, pick the last good one, **Promote to Production** (instant, no rebuild). |
| Bad migration | Migrations are forward-only: restore from the pre-push backup or write a new corrective migration; do not edit applied migration files. |
| Abuse or runaway sign-ups | Supabase, Authentication, turn **Allow new users to sign up** off (existing users keep working); or set `ALLOWED_EMAILS` in Vercel to your own address and redeploy. |
| Webhook failing | Stripe retries for up to 3 days and replays are harmless (`stripe_events`). Fix, then resend failed events from Developers, Webhooks. Disable the endpoint only if it causes harm. |
| Wrong plan on a user | Fix it with `update public.profiles set plan = ... where user_id = ...` in the SQL editor (same statement as in step 2.7); the webhook is the only other writer. |
| Secret leaked | Rotate it at the source (Supabase API keys, Stripe API keys or webhook secret), update Vercel, redeploy. |
