# Production launch runbook

Everything only you can do, in the order it has to happen. Tick the boxes here as you go; `docs/LAUNCH.md` stays the overall checklist (the item name is given in _italics_ after each step so you can find it there). Terms follow [`GLOSSARY.md`](../GLOSSARY.md).

Dashboards change their labels now and then: steps name the page and the setting, not exact click paths.

**Before you start**

- Items marked **(needs PR)** depend on code that may not be merged yet. Check that the PR is merged before the step.
- Never paste a secret into chat, a PR or the repo. Secrets go only into Vercel, Supabase or GitHub secrets.
- Run the preflight whenever the runbook says so. It prints only variable names and PASS/WARN/FAIL, never values:

  ```sh
  pnpm preflight --env-file .env.production.local            # env only
  pnpm preflight --env-file .env.production.local --url https://leetlog.dev --demo off
  pnpm preflight --target test --url https://test.leetlog.dev   # deployed site only; reads VERCEL_AUTOMATION_BYPASS_SECRET from your shell
  ```

  `--env-file` can be a file made with `vercel env pull .env.production.local --environment=production`. Variables marked Sensitive in Vercel are not returned by `env pull`; add those lines (for example `SUPABASE_SECRET_KEY`) to the file by hand. Delete the file afterwards. Exit code 1 means something must be fixed.

**The order in one glance:** 1 Decisions, 2 The two Supabase projects, 3 Domain and Vercel, 4 Stripe, 5 Google sign-in, 6 Email, 7 Legal and processors, 8 Monitoring and backups, 9 Content blockers, 10 GitHub and the deploy pipeline (the Test environment), 11 Demo mode, 12 Go-live, 13 Rollback and emergencies, 14 Cutting a Release.

**Two environments** (see the glossary: _Test environment_, _Production_, _Release_). **Test** is `test.leetlog.dev`, updated by every merge to `main`, with its own Supabase project and Stripe test mode. **Production** is `leetlog.dev`, updated only by publishing a GitHub Release. Both deploy from GitHub Actions through the Vercel CLI ([ADR 0012](adr/0012-cli-deploys-from-actions.md)), so set up Test first and use it to rehearse everything below.

---

## 1. Decisions to make first (5 minutes)

- [ ] **Domain choice**: apex `leetlog.dev` or `www.leetlog.dev`? Recommended: apex, with `www` redirecting to it. Everything below assumes apex; the value is `NEXT_PUBLIC_SITE_URL`. _Domain and DNS_
- [ ] **Sign-up gate**: recommended is no gate (`ALLOWED_EMAILS` empty = anyone can sign in; Free is capped at 20 Problems and Stripe charges are the friction). If you want a gate, keep `ALLOWED_EMAILS` set and say who may sign in. Rate limits and CAPTCHA (step 2.6) are the abuse defence. _Open sign-ups_
- [ ] **Supabase tier**: the free tier pauses inactive projects and has no backups. Recommended: Pro (about $25/month) for production. _Production Supabase, Backups_
- [ ] **Analytics and error tools**: pick them now (steps 8.2 and 8.3); the app works without them.

## 2. The two Supabase projects

**2.1 Create the project** _Production Supabase_

- [ ] Create two new Supabase projects: **production** and **test** (neither is the one you develop against). Pick the region closest to your users and a strong database password for each; store them in your password manager.
- [ ] Choose the tier you decided on in step 1 for production. Test can stay on the free tier; the nightly workflow pings it so it is not paused.

**2.2 Migrations**

The deploy pipeline applies them for you (`supabase db push` against the environment's database, before the new code goes live). Nothing to do by hand except the first time you want to look: `supabase link --project-ref <ref>` and `supabase db push --dry-run` show what would run.

- [ ] After the first Test deploy (step 10), in the dashboard Table Editor `profiles`, `problems`, `stripe_events` etc. exist and every table shows RLS enabled. Same check after the first Release.

> **Migrations must be backward-compatible.** They run *before* the new code is live, so for a while the previous version runs on the new schema. Add columns as nullable or with a default, add before you remove (ship the code that stops using a column in one Release, drop it in the next), never rename in place. Migrations are forward-only; take a backup (step 8.1) before any `db push` that drops or rewrites data.

**2.3 Collect the keys** (Project Settings, API keys), for each project

- [ ] `NEXT_PUBLIC_SUPABASE_URL` (`https://<ref>.supabase.co`)
- [ ] `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
- [ ] `SUPABASE_SECRET_KEY` (`sb_secret_...`): server-only; never set it with a `NEXT_PUBLIC_` prefix.
- [ ] The database connection string (Connect, Session pooler, with the database password): the `SUPABASE_DB_URL` secret of step 10.

**2.4 Auth URL configuration** (Authentication, URL Configuration) _Site URL; Preview auth redirects_

- [ ] **Site URL**: `https://leetlog.dev` (test project: `https://test.leetlog.dev`)
- [ ] **Redirect URLs**: add `https://leetlog.dev/auth/callback` (test project: `https://test.leetlog.dev/auth/callback`, and `https://*-<your-vercel-team-slug>.vercel.app/auth/callback` for branch previews). (The app builds the callback from the request origin, so every origin you want to sign in from must be listed.) If a redirect URL is missing, Supabase ignores `redirectTo` and sends the OAuth `code` to the Site URL; the proxy forwards a stray `code` on `/`, `/home` or `/login` to `/auth/callback`, but fix the allowlist anyway (the callback URL carries `?next=…`, so use a glob such as `https://leetlog.dev/auth/callback**`, and test one Google sign-in).

**2.5 Sign-ups** _Open sign-ups_

- [ ] Authentication, Sign In / Providers: **Allow new users to sign up** is on.
- [ ] Email provider: keep it on. Email code sign-in needs it (step 6).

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

- [ ] Add `leetlog.dev` and `www.leetlog.dev` in Vercel (Project, Settings, Domains). Mark `leetlog.dev` as primary; Vercel then redirects `www` to it (308).
- [ ] Add `test.leetlog.dev` as well, assigned to no Git branch (the pipeline points it at each Test deployment with `vercel alias`). Add its DNS record the same way.
- [ ] Add the DNS records Vercel shows at your registrar (typically `A 76.76.21.21` for the apex and `CNAME cname.vercel-dns.com` for `www`; use the values Vercel displays, they win). See `docs/ops/dns-and-email.md`.
- [ ] Wait for the certificate (Vercel shows "Valid Configuration"). Vercel redirects http to https by itself.
- [ ] `curl -sI http://leetlog.dev/home` answers a 308 to `https://leetlog.dev/home`; `curl -sI https://www.leetlog.dev/home` answers a redirect to the apex.

**3.2 Environment variables** _Production env vars_

Set these in Vercel, Project, Settings, Environment Variables. The pipeline pulls them with the Vercel CLI, so the scope decides which environment gets them:

- **Production** scope: the table below, with the production Supabase project and live Stripe objects.
- **Preview** scope, restricted to the Git branch **`main`**: the same names for the Test environment: the test Supabase project, Stripe **test** keys, a test price pair, `NEXT_PUBLIC_SITE_URL=https://test.leetlog.dev`, and `NEXT_PUBLIC_DEV_LOGIN=true` (the dev sign-in form for the Personas; allowed on Test, forbidden on Production). Set `DEMO_ENABLED=true`, `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` there too if you want the Demo on Test. Other branches' previews keep whatever Preview variables you scope to them; give them the test project too, never production.

| Variable | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | from 2.3 | public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | from 2.3 | public |
| `SUPABASE_SECRET_KEY` | from 2.3 | secret |
| `NEXT_PUBLIC_SITE_URL` | `https://leetlog.dev` | bare origin, no trailing slash. **Required**: the pipeline stops if it is missing, and the app never derives it from `VERCEL_URL` at build time. |
| `STRIPE_SECRET_KEY` | `sk_live_...` (step 4) | secret |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (step 4.3) | secret |
| `STRIPE_PRICE_PRO` | `price_...` (step 4.2) | |
| `STRIPE_PRICE_LIFETIME` | `price_...` (step 4.2) | |
| `ALLOWED_EMAILS` | leave **unset** for open sign-ups | |
| `NEXT_PUBLIC_DEV_LOGIN` | **never set on Production** | it shows the dev sign-in form |

- [ ] Changing a variable takes effect with the next deploy (`NEXT_PUBLIC_*` values are baked in at build time): merge to `main` for Test, or redeploy the current Release's workflow run for Production.
- [ ] Run `pnpm preflight --env-file .env.production.local` and fix every FAIL. (It will fail on Stripe until step 4 is done, and on the testimonials until step 9.)

## 4. Stripe

Payments are built and tested in test mode (see `docs/payments.md`). Do the whole of this section first in test mode with `sk_test_` keys, buy once with card `4242 4242 4242 4242` on the Test environment, then repeat with live objects.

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

- [ ] Developers, Webhooks, Add endpoint: URL `https://leetlog.dev/api/stripe/webhook`
- [ ] Select exactly these four events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
- [ ] Copy the signing secret (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` and redeploy.
- [ ] Verify: `curl -s -o /dev/null -w "%{http_code}\n" -X POST https://leetlog.dev/api/stripe/webhook` prints `400` (unsigned requests are rejected, proving the route is deployed).

**4.4 Live-mode check**

- [ ] With the live keys, buy Pro with your own card (or a 100% coupon), confirm `/account` shows Pro, open the billing portal, cancel, refund yourself in the dashboard.
- [ ] Stripe, Developers, Webhooks shows the deliveries as `200`.

## 5. Google sign-in _Google OAuth out of testing mode_

Sign-in goes through Supabase's Google provider (`provider: "google"`).

- [ ] Google Cloud Console, APIs and Services, OAuth consent screen: User type **External**.
- [ ] App name `LeetLog`, support email `support@leetlog.dev`, app logo (120x120 PNG of the "L" mark; use `src/app/icon.svg` exported, or the generated icon once the icons PR is merged), app home page `https://leetlog.dev`, privacy policy `https://leetlog.dev/privacy`, terms `https://leetlog.dev/terms`.
- [ ] Authorized domains: `leetlog.dev` (verify it in Google Search Console first).
- [ ] Scopes: only `openid`, `email`, `profile` (non-sensitive, so verification is quick).
- [ ] Credentials: OAuth client (Web application). Authorized redirect URI: `https://<production-project-ref>.supabase.co/auth/v1/callback`. Put client id and secret into Supabase, Authentication, Providers, Google.
- [ ] Click **Publish app** (move from Testing to In production) and submit for verification if Google asks. Until then, only test users can sign in.
- [ ] Verify on production: signing in with a Google account that is not a test user works.

## 6. Email _Transactional email_

Email code sign-in ([ADR 0018](adr/0018-email-sign-in-by-code-only.md)) depends on it. Without custom SMTP, Supabase's built-in mailer reaches only project team addresses, about 2 emails per hour. Do it for **Test first** (before the Email code PR merges), then Production. Records: `docs/ops/dns-and-email.md`.

```mermaid
flowchart LR
  A[Server action] -->|signInWithOtp| B[Supabase Auth] -->|SMTP| C[Resend] -->|noreply@leetlog.dev| D[Inbox]
```

**6.1 Resend and DNS** (once, shared by both projects)

- [ ] Resend: add the domain `leetlog.dev`.
- [ ] DNS: the SPF, DKIM and DMARC records Resend shows (shape in `docs/ops/dns-and-email.md`); wait for "verified".
- [ ] Resend: one API key per environment (`leetlog-test`, `leetlog-prod`), permission "Sending access", domain `leetlog.dev`. It goes straight into Supabase, nowhere else.

**6.2 Supabase auth settings** (per project: test, then production)

Set in the dashboard by you, not by the deploy (why: below). Management API field names in brackets, for finding the setting.

| Dashboard page | Setting | Value |
|---|---|---|
| Authentication, Emails, SMTP Settings | custom SMTP | on |
| | Sender email / name | `noreply@leetlog.dev` / `LeetLog` (`smtp_admin_email`, `smtp_sender_name`) |
| | Host / port | `smtp.resend.com` / `465` (`smtp_host`, `smtp_port`) |
| | Username / password | `resend` / the environment's Resend API key (`smtp_user`, `smtp_pass`) |
| | Minimum interval per user | 60 s (`smtp_max_frequency`) |
| Authentication, Sign In / Providers, Email | Email provider | on |
| | Confirm email | leave on |
| | Email OTP length | 6 (`mailer_otp_length`) |
| | Email OTP expiration | 600 s (`mailer_otp_exp`) |
| Authentication, Emails, Templates: **Magic link** | subject | `Your LeetLog code: {{ .Token }}` (`mailer_subjects_magic_link`) |
| | body | contents of `supabase/templates/email-code.html` (`mailer_templates_magic_link_content`) |
| Authentication, Emails, Templates: **Confirm signup** | subject + body | the same two (`mailer_subjects_confirmation`, `mailer_templates_confirmation_content`) |
| Authentication, Rate Limits | emails sent per hour | well above expected sign-ups per hour, e.g. 100 (`rate_limit_email_sent`) |

- Both templates: with Confirm email on, a **new** user gets "Confirm signup", an existing one "Magic link". Same code email either way.
- Template body = the repo file, verbatim. A change to the file means pasting it again on both projects.
- The local stack gets the same values from `supabase/config.toml`.

**Why the dashboard and not `supabase config push` in the deploy**

| `config push` would | Risk |
|---|---|
| need `SUPABASE_ACCESS_TOKEN` in Actions | an account-wide Management API token, where the deploy today has only the database URL |
| push the whole `[auth]` block of `config.toml` | local values (`site_url` = localhost, local redirect URLs, Confirm email off, local rate limits) overwrite the hosted ones unless every one is mirrored in `[remotes.*]` |
| run on every deploy | settings that change about once a year |

**6.3 Check** (per project)

- [ ] `/login` → "Continue with email" with your own address → the email arrives from `noreply@leetlog.dev`, subject `Your LeetLog code: 123456`, in the inbox (not spam).
- [ ] Gmail "Show original": SPF, DKIM and DMARC all PASS.
- [ ] Typing the code signs you in; Insights shows the Login with `method: "email"`.

**6.4 Rate limits (open risk)** _Rate limiting / abuse_

- Both server actions call Supabase Auth **from the server**, so Supabase sees Vercel's IP for every visitor.
- The per-IP limits then act as app-wide limits:

  | Limit (5 min, per IP) | Default | Field |
  |---|---|---|
  | Sign-ups and sign-ins (code sends) | 30 | `rate_limit_otp` |
  | Token verifications (code checks) | 30 | `rate_limit_verify` |

- Symptom: everyone at once gets "Too many codes requested" (send and code check).
- Seen on: Technical dashboard, App Errors per Hour by Source, source `email-code-rate-limit`.
- Until fixed: raise both limits on the project (Authentication, Rate Limits) to what the beta needs.
- Fix (follow-up issue): forward the visitor's IP.
  - Supabase Auth (v2.194 locally): setting `security_sb_forwarded_for_enabled` (default off) reads an `Sb-Forwarded-For` header.
  - Confirm with Supabase docs or support how that header is trusted (which key the request must carry).
  - Then send the client IP from the server actions and turn the setting on.

**6.5 Support inbox** _Support inbox_

- [ ] Create `support@leetlog.dev` (mailbox or forward to your own address); send it a test mail. The login and legal pages already show this address.

## 7. Legal and processors

- [ ] **Privacy policy, Terms, Imprint** _Privacy policy; Terms of service; Imprint_: replace the placeholder text in `src/app/(marketing)/privacy/page.tsx` and `terms/page.tsx` (Plans, refunds, cancellation; a postal address if your jurisdiction requires an imprint). Have a lawyer or a trusted template review them.
- [ ] Processors found in the code, to name in the privacy policy: **Supabase** (database, authentication, hosting of user data), **Vercel** (hosting, request logs), **Google** (sign-in), **Stripe** (payments). Add any analytics or monitoring tool you pick in step 8.
- [ ] Cookies found in the code (re-check if code changes): the Supabase session cookies (strictly necessary), a timezone cookie (`src/components/shell/timezone-cookie.tsx`, functional) and the theme preference in the browser's local storage (functional). Nothing for tracking or advertising, so **no cookie banner is needed** unless the analytics tool you pick sets non-essential cookies. _Cookie consent_
- [ ] **DPAs** _Data processing agreements_: sign or accept the Data Processing Addendum in each dashboard: Supabase (Organization settings, Legal documents), Vercel (Team settings, Legal; the DPA is incorporated into its terms, download the signed copy), Stripe (Settings, Legal; accepted via the Stripe Services Agreement). Keep the PDFs.

## 8. Backups and monitoring

**8.1 Backups** _Backups_

- [ ] Supabase, Database, Backups: on the Pro tier daily backups are on by default; consider the PITR add-on if you want point-in-time recovery.
- [ ] Take a manual backup before each Release that carries a migration which drops or rewrites data (Dashboard backup, or `supabase db dump -f backup.sql` against the linked project).
- [ ] The nightly export (`.github/workflows/export.yml`) writes Production's tables, without the Demo user and the Personas, to a 14-day workflow artifact (never to git). It runs only while `DEPLOY_ENABLED` is `true`. Add the `BACKUP_AGE_RECIPIENT` secret to the `production` Environment to encrypt it; see [`runbook-ops.md`](runbook-ops.md).

**8.2 Analytics** _Analytics_

- [ ] Pick a privacy-friendly tool (Plausible, Umami, PostHog with cookieless mode). Create the account and give the key to the next package that wires it in. Nothing in the app tracks yet.

**8.3 Error monitoring** _Error monitoring_

- [ ] Pick a tool (Sentry, or Vercel's built-in log drain plus alerts) and create the project/DSN. Until then, check Vercel, Logs, and set a Vercel alert for failed deployments and error spikes.

## 9. Content blockers

- [ ] **BLOCKER: real testimonials** _Replace the invented testimonials_: collect real quotes **with permission** and replace the entries in `src/features/landing/testimonials-data.ts` (the single place content lives, and remove its `PLACEHOLDERS` comment). The preflight fails while the marker is present. If you have none, hide the section instead (the guard package does this by default).
- [ ] **Demo video** _Demo video_: record a short looping, muted video (under 3 MB, 16:9) and send it; it swaps in for the demo screenshot.
- [ ] **SEO, OG image, icons** **(needs PR)** _SEO; Open Graph image; Favicon_: once merged, verify `https://leetlog.dev/robots.txt` and `/sitemap.xml` load (the preflight smoke test checks both), and paste `https://leetlog.dev` into a social preview checker.

## 10. GitHub and the deploy pipeline (the Test environment) _Staging / preview environments; Preview auth redirects_

Merging to `main` deploys Test; publishing a Release deploys Production. Both run `.github/workflows/deploy-*.yml`, which stay dark until `DEPLOY_ENABLED` is `true`, so everything below can be done at your own pace. Use exactly these names.

**10.1 Vercel project**

- [ ] Create a Vercel API token (Account Settings, Tokens) and note the team id and the project id (Project, Settings; `.vercel/project.json` after `vercel link`).
- [ ] Project, Settings, Git: nothing to change. `vercel.json` already switches Git deployments off for `main` only, so other branches keep their automatic previews.
- [ ] Project, Settings, Deployment Protection: keep **Vercel Authentication** on (it protects Test). Create a **Protection Bypass for Automation** and copy its secret.

**10.2 GitHub repository** (Settings, Secrets and variables, Actions)

| Kind | Name | Value |
|---|---|---|
| Secret | `VERCEL_TOKEN` | the token from 10.1 |
| Secret | `VERCEL_ORG_ID` | the Vercel team id |
| Secret | `VERCEL_PROJECT_ID` | the Vercel project id |
| Variable | `DEPLOY_ENABLED` | set to `true` **last** (step 10.4) |
| Variable | `TEST_URL`, `PROD_URL` | optional: the hosts to deploy to before the domain is live, e.g. `https://leetlog-test.vercel.app` and `https://<project>.vercel.app`. Default `https://test.leetlog.dev` and `https://leetlog.dev`; delete both once the domain works. |

A project-scoped Vercel token (`vcp_…`) is enough: the Test alias goes through the REST API, because `vercel alias set` needs a user lookup such a token may not do.

**10.3 GitHub Environments** (Settings, Environments)

| Environment | Deployment branches and tags | Secrets |
|---|---|---|
| `test` | selected branches: `main` | `SUPABASE_DB_URL` (test project), `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`, `VERCEL_AUTOMATION_BYPASS_SECRET` |
| `production` | selected tags: `v*`, and the branch `main` (the nightly export and demo reset run on `main`; only a published Release ever deploys) | `SUPABASE_DB_URL` (production project), `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`, `PERSONA_PASSWORD` |

- Test Personas keep the repo's dev password (`leetlog-dev-password`); Production Personas get `PERSONA_PASSWORD` (a long random value). Never set a Persona password anywhere else.
- Each environment has its own database, so give the Demo user an email and password per environment (`demo@leetlog.dev` is fine on both).
- Optionally add yourself as a required reviewer on `production`.

**10.4 First deploy**

- [ ] Set `DEPLOY_ENABLED` to `true`, then merge anything to `main` (or run *Deploy to Test* from the Actions tab's *Re-run*). The run first runs CI on the commit, then applies the migrations to the test project, seeds the Demo user and Personas, deploys, points `test.leetlog.dev` at it and runs `pnpm preflight --target test --url https://test.leetlog.dev`.
- [ ] Open `https://test.leetlog.dev`, sign in with a Persona from the dev sign-in form, and check the deployment in Vercel shows its commit and branch.
- [ ] Supabase (test project): Google provider on with the same OAuth client, and add `https://<test-ref>.supabase.co/auth/v1/callback` to the client's redirect URIs.
- [ ] Optionally set `ALLOWED_EMAILS` for the Preview scope so strangers cannot sign in to Test.

**10.5 E2E as a required check** _(story 47 of #356)_

- [ ] Once the repository has rulesets (GitHub Pro, or public; [ADR 0014](adr/0014-dependency-updates-merged-by-renovate-and-the-fix-agent.md) explains why it has none today): Settings, Rules, a ruleset on `main` requiring the checks `Lint, typecheck, test, build`, `Database tests` and `E2E tests`.
- Until then nothing blocks a red merge by hand. The Renovate merge gate already refuses any PR whose checks are not all SUCCESS, `E2E tests` included, and "Deploy to Test" deploys only after CI (with E2E) passed.

**Preflight on the Test environment** (from your own machine): `VERCEL_AUTOMATION_BYPASS_SECRET=... pnpm preflight --target test --url https://test.leetlog.dev`. With `--url` and no `--env-file` it checks only the deployed site; add `--env-file` to check a variables file as well.

## 11. Demo mode and extra firewalling **(needs PR #32, demo mode)**

- [ ] Follow `docs/runbook-demo.md` (arrives with that PR) for the demo user, its password and the `DEMO_RESET_ENABLED` GitHub repository variable (Settings, Secrets and variables, Actions, Variables).
- [ ] Vercel, Firewall: add a rate-limit rule for the path `/demo` (for example 20 requests per minute per IP) so the demo cannot be used to hammer the database.
- [ ] Tell the preflight the intent: `--demo on` if the demo should be live, `--demo off` if not.

## 12. Go-live checklist

**12.1 Leave the beta setup** (see #172). During the invite-only beta, Production runs on `*.vercel.app` hosts and on Stripe **test** keys from the same sandbox as Test ("LeetLog Test", two webhook endpoints: `leetlog-test`, `leetlog-prod`). Undo that before announcing:

- [ ] **Stripe live mode:** activate the account (business details, `LEETLOG` descriptor, support email, Revolut). In live mode, create the products, the customer portal and a webhook to `https://leetlog.dev/api/stripe/webhook` with the same four events, API version and Snapshot payload (sections 4.2 and 4.3).
- [ ] **Vercel Production:** `STRIPE_SECRET_KEY` (`sk_live_`), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_LIFETIME` to the live values. The "Test payments" note disappears by itself with a live key.
- [ ] **Production database:** beta testers' Plans and Stripe ids come from the sandbox; a test customer id breaks "Manage billing" and checkout against live keys ("No such customer"). Before the first live deploy, clear them and keep or grant Plans on purpose:
  `update public.profiles set stripe_customer_id = null, stripe_subscription_id = null, current_period_end = null, plan = case when plan = 'lifetime' then 'lifetime' else 'free' end where stripe_customer_id is not null;`
  (Personas are re-seeded on every release anyway.)
- [ ] **Stripe sandbox:** delete the `leetlog-prod` webhook endpoint and cancel leftover test subscriptions in "LeetLog Test". It stays the sandbox for Test.
- [ ] **Domain:** buy `leetlog.dev` and add `leetlog.dev`, `www.leetlog.dev` (redirect) and `test.leetlog.dev` to the Vercel project (section 3). Then delete the repository variables `TEST_URL` and `PROD_URL` (the workflows fall back to the domain), and update `NEXT_PUBLIC_SITE_URL` (Production and Preview), the Supabase Site URL and redirect URLs of both projects, and the `leetlog-test` webhook URL in Stripe. The Google OAuth client needs no change (it redirects to Supabase).

- [ ] `pnpm preflight --env-file .env.production.local --url https://leetlog.dev --demo <on|off>`: zero FAIL. Read the WARNs.
- [ ] Sign up with a fresh Google account on production: you land on the dashboard on Free, see the Problem limit and the upgrade prompts.
- [ ] Start a Pro checkout from `/home` pricing while signed out: you go through sign-in and land in Stripe Checkout (live mode, real price).
- [ ] Confirm `support@leetlog.dev` receives mail and the privacy/terms pages show real text.
- [ ] Delete the local `.env.production.local`.
- [ ] Publish the first Release (step 14); the pipeline runs the same preflight against `https://leetlog.dev --demo on` and shows the deployment URL in the run summary.
- [ ] Announce.

## 13. Rollback and emergencies

| Problem | Action |
|---|---|
| Bad Production deploy | Vercel, Deployments, pick the last good one, **Instant Rollback** (no rebuild; domains point back at once). The database is not rolled back, which is why migrations must be backward-compatible. Then ship the fix as the next Release. |
| Bad Test deploy | Merge a fix or revert to `main`; Test is rebuilt by the next push. |
| Bad migration | Migrations are forward-only: restore from the pre-push backup or write a new corrective migration; do not edit applied migration files. |
| Pipeline failed halfway | Read the run. A failed build or check changed nothing. After *Apply migrations* the database is ahead of the live code, which is fine for a backward-compatible migration; fix forward and re-run the workflow (migrations and seeds are idempotent). |
| Abuse or runaway sign-ups | Supabase, Authentication, turn **Allow new users to sign up** off (existing users keep working); or set `ALLOWED_EMAILS` in Vercel to your own address and redeploy. |
| Webhook failing | Stripe retries for up to 3 days and replays are harmless (`stripe_events`). Fix, then resend failed events from Developers, Webhooks. Disable the endpoint only if it causes harm. |
| Wrong plan on a user | Fix it with `update public.profiles set plan = ... where user_id = ...` in the SQL editor (same statement as in step 2.7); the webhook is the only other writer. |
| Secret leaked | Rotate it at the source (Supabase API keys, Stripe API keys or webhook secret), update Vercel, redeploy. |

## 14. Cutting a Release _Release_

Production changes only when you publish a GitHub Release (pre-releases do not deploy). Use a tag that starts with `v` (the `production` Environment only accepts those), for example `v1.0.0`.

1. Check Test: `https://test.leetlog.dev` is on the commit you want and its last *Deploy to Test* run is green.
2. Check the pending migrations (`supabase/migrations`) are backward-compatible (step 2.2) and take a backup (step 8.1) if one drops or rewrites data.
3. GitHub, Releases, Draft a new release: create the tag `vX.Y.Z` on `main`, generate the notes, **Publish release** (or `gh release create vX.Y.Z --target main --generate-notes`). The generated notes list the fix agent's fixes and reverts and the dependency updates in their own sections (`.github/release.yml`), above everything else: read them before publishing, since nothing else stands between those merges and Production.
4. Watch *Deploy to Production* in the Actions tab: it checks out the tag, runs `pnpm check`, builds, applies the migrations to the production project, re-seeds the Demo user and Personas, deploys with `--prod` and runs the preflight against `https://leetlog.dev`. The deployment URL is in the run summary.
5. If it goes wrong, step 13. Never move or delete a published tag; publish a new one.
