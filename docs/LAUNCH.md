# Launch checklist

Everything to cover before LeetLog goes live at leetlog.dev. One line per item. Terms follow [`GLOSSARY.md`](../GLOSSARY.md).

> Open PRs, merge order and leftovers: [`launch-status.md`](launch-status.md). Production setup steps: `runbook-launch.md` (`docs/runbook-launch.md`).
>
> **Launch blocker:** Replace the invented testimonials with real ones. See [Content & marketing](#content--marketing).

## Environments

- [ ] **Test environment**: `test.leetlog.dev` with its own Supabase project, deployed by every merge to `main` (`docs/runbook-launch.md`, section 10).
- [ ] **Preview auth redirects**: add the preview and Test URLs to the Supabase redirect allowlist.
- [ ] **Domain and DNS**: point leetlog.dev at Vercel, force HTTPS, pick `www` or apex and redirect the other.
- [ ] **Site URL**: set the Supabase Site URL and `/auth/callback` redirect to `https://leetlog.dev`.
- [ ] **Production env vars**: set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_EMAILS` in Vercel; never set `NEXT_PUBLIC_DEV_LOGIN`. _(done in #34, `pnpm preflight` and `docs/runbook-launch.md`; setting them is yours (merged))_

## Auth & accounts

- [ ] **Production Supabase**: a dedicated project, migrations applied with `supabase db push`, on a paid tier if the free tier pauses.
- [ ] **Google OAuth out of testing mode**: publish the consent screen, add the app name, logo, domain and privacy link, and pass Google's verification.
- [ ] **Open sign-ups**: turn *Allow new users to sign up* back on and decide what replaces the `ALLOWED_EMAILS` gate. _(done in #33 (code and copy; the Supabase switch is yours, see launch-status.md) (merged))_
- [x] **Private beta message**: remove or reword it once sign-ups are open. _(done in #33 (merged))_
- [x] **Account deletion**: a user can delete their account; `on delete cascade` removes their rows. _(done in #35 (merged))_
- [x] **Data export**: a user can download their own Problems, Attempts, templates and patterns. _(done in #39, stacked on #35 (merged))_

## Payments

Stripe, USD prices, payouts to a Revolut account. No Stripe Tax: the seller is Swiss and below the Swiss VAT threshold. EU consumer VAT on digital services from a non-EU seller has no such threshold, so check this with an accountant before launch. No trial; 14-day refund on first purchases, handled by hand in the Stripe dashboard. Everything is built against Stripe test mode first.

- [ ] **Stripe account**: business details, Revolut payout account, no tax registration for now.
- [x] **Pro subscription**: $5 per month Stripe price, hosted Checkout.
- [x] **Lifetime one-time payment**: $100 Stripe price, hosted Checkout. Completing it cancels any running Pro subscription at once, without refund; a Lifetime user never sees a Pro button.
- [x] **Customer portal**: Pro users can cancel, change card and see invoices. Hidden for users without a Stripe customer.
- [x] **Webhooks**: a verified endpoint for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`. A `stripe_events` table makes replays harmless. Pro stays active through Stripe's retries and lapses only when the subscription is deleted.
- [x] **Plan stored per user**: a `profiles` row per user (created on sign-up, default Free) with `plan`, Stripe customer and subscription ids and `current_period_end`. Users can read it, never write it; only the webhook writes it, using the server-only key.
- [x] **Pricing calls to action**: Pro and Lifetime buttons go to sign-up and then straight to checkout via `?plan=pro|lifetime`, which must survive the Google OAuth redirect.
- [ ] **Beta users**: when `ALLOWED_EMAILS` goes, they become Free; grant yourself Lifetime with a one-off SQL update. _(done in #33 (`docs/ops/beta-users.sql`; you still run it) (merged))_
- [x] **Test personas** (local seed, behind `NEXT_PUBLIC_DEV_LOGIN`): Fiona Free (9 Problems), Frank Full (Free, exactly 20), Peter Pro (38), Lulu Lifetime (47), Larry Lapsed (Free, 31, no activity for two months), Emil Empty (Free, 0 Problems: empty tracker and dashboard; every persona keeps the one default Hash Map Template and Pattern, so delete those two for fully empty Templates and Patterns pages; Newton New is exactly a new sign-up: no Problem, the two defaults). Their logs are generated, see docs/adr/0003-generated-seed-sql.md. They have no Stripe ids; billing is tested by buying as a fresh user in test mode.
- [x] **Payment tests**: Vitest for the Problem limit per persona, the webhook handler (signature, replay, Pro to Lifetime, lapse) and an RLS check that a user cannot write their own `plan`.

## Product

- [x] **Problem limit enforcement**: Free stops at 20 Problems on the server, not just in the UI (database trigger; the UI detects error code `P0001` with message `problem_limit_reached`). Server-side roles (seed, import script) are exempt by design.
- [x] **Upgrade prompts**: show the limit before it is hit and link to Pro and Lifetime.
- [x] **Existing users over the limit**: a Lapse keeps all data; only creating new Problems is blocked (see Lapse in the glossary).
- [ ] **Demo view**: try the app without an account, with sample data and no writes to real tables. Built and merged dark (spec: `docs/specs/demo-mode.md`); tick when `DEMO_ENABLED=true` is live in production. Rollout and password rotation: `docs/runbook-demo.md`.
  - [ ] Vercel firewall rule rate-limiting `/demo` (each visit may cause a demo sign-in).
  - [ ] Analytics: skip or tag sessions carrying the `ll_demo` cookie so demo traffic does not pollute product metrics.
  - [ ] When `robots.txt` exists (see SEO below): `Disallow: /demo`.
  - [ ] Set the `DEMO_RESET_ENABLED` repository variable so the nightly *Demo Reset* workflow runs.
- [x] **First-run experience**: a new account sees useful empty states, not a blank dashboard. _(#42)_

## Content & marketing

- [ ] **BLOCKER: Replace the invented testimonials with real ones.** Fake reviews must never reach real customers. _(done in #37, the guard hides them in production; real ones are still needed (merged))_
- [ ] **Demo video**: record a short looping, muted video and swap it in for the demo screenshot.
- [x] **SEO**: title, description, canonical URL, `sitemap.xml` and `robots.txt`. _(done in #38 (merged))_
- [x] **Open Graph image**: a 1200×630 image with the slogan "The right way to LeetCode". _(done in #36 (merged))_
- [x] **Favicon and app icons**: favicon, Apple touch icon and web manifest icons from the "L" mark. _(done in #36 (merged))_

## Legal

- [x] **Privacy policy**: reviewed by the owner (2026-11-30); name Supabase, Vercel, Google, Stripe and any analytics as processors.
- [x] **Terms of service**: reviewed by the owner (2026-11-30); cover Plans, refunds and cancellation.
- [ ] **Imprint**: legal notice with name and address, if required where the business is based.
- [ ] **Cookie consent**: list the cookies used; add a banner only if analytics or other non-essential cookies are set.
- [ ] **Data processing agreements**: sign the DPAs with Supabase, Vercel and Stripe.

## Operations

- [ ] **Transactional email**: a sender domain for leetlog.dev with SPF, DKIM and DMARC; custom SMTP in Supabase.
- [x] **Support inbox**: `support@leetlog.dev` receives mail and someone reads it. _(ImprovMX → Gmail, replies via Resend; `docs/ops/dns-and-email.md`)_
- [ ] **Analytics**: pick a privacy-friendly tool and track sign-ups and upgrades. _(done in #40, seam only; pick a tool (merged))_
- [ ] **Error monitoring**: capture server and client errors with alerts. _(done in #40, seam and error pages only; pick a tool (merged))_
- [ ] **Backups**: enable Supabase backups; stop the nightly CSV export committing other users' data to `exports/` in the repo. _(done in #41, stops committing to git; enable Supabase backups yourself (merged))_
- [ ] **Rate limiting / abuse**: limit auth, server actions and the API; check Supabase auth rate limits and CAPTCHA.
- [x] **Accessibility pass**: keyboard use, focus states, contrast and screen-reader labels on landing, login and app. _(done in #45 (merged))_
- [x] **Performance pass**: Lighthouse on `/home` and the dashboard; check image sizes and bundle size. _(done in #44, stacked on #42 (merged))_
- [ ] **Security review**: RLS on every table, secret key server-only, webhook signatures verified. _(done in #43, stacked on #32 (merged))_
