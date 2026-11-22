# Launch checklist

Everything to cover before LeetLog goes live at leetlog.io. One line per item. Terms follow [`GLOSSARY.md`](../GLOSSARY.md).

> **Launch blocker:** Replace the invented testimonials with real ones. See [Content & marketing](#content--marketing).

## Environments

- [ ] **Staging / preview environments**: Vercel preview deploys need their own Supabase project, not production data.
- [ ] **Preview auth redirects**: add the preview and staging URLs to the Supabase redirect allowlist.
- [ ] **Domain and DNS**: point leetlog.io at Vercel, force HTTPS, pick `www` or apex and redirect the other.
- [ ] **Site URL**: set the Supabase Site URL and `/auth/callback` redirect to `https://leetlog.io`.
- [ ] **Production env vars**: set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_EMAILS` in Vercel; never set `NEXT_PUBLIC_DEV_LOGIN`.

## Auth & accounts

- [ ] **Production Supabase**: a dedicated project, migrations applied with `supabase db push`, on a paid tier if the free tier pauses.
- [ ] **Google OAuth out of testing mode**: publish the consent screen, add the app name, logo, domain and privacy link, and pass Google's verification.
- [ ] **Open sign-ups**: turn *Allow new users to sign up* back on and decide what replaces the `ALLOWED_EMAILS` gate.
- [ ] **Private beta message**: remove or reword it once sign-ups are open.
- [ ] **Account deletion**: a user can delete their account; `on delete cascade` removes their rows.
- [ ] **Data export**: a user can download their own Problems, Attempts, templates and patterns.

## Payments

Stripe, USD prices, payouts to a Revolut account. No Stripe Tax: the seller is Swiss and below the Swiss VAT threshold. EU consumer VAT on digital services from a non-EU seller has no such threshold, so check this with an accountant before launch. No trial; 14-day refund on first purchases, handled by hand in the Stripe dashboard. Everything is built against Stripe test mode first.

- [ ] **Stripe account**: business details, Revolut payout account, no tax registration for now.
- [ ] **Pro subscription**: $5 per month Stripe price, hosted Checkout.
- [ ] **Lifetime one-time payment**: $100 Stripe price, hosted Checkout. Completing it cancels any running Pro subscription at once, without refund; a Lifetime user never sees a Pro button.
- [ ] **Customer portal**: Pro users can cancel, change card and see invoices. Hidden for users without a Stripe customer.
- [ ] **Webhooks**: a verified endpoint for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`. A `stripe_events` table makes replays harmless. Pro stays active through Stripe's retries and lapses only when the subscription is deleted.
- [ ] **Plan stored per user**: a `profiles` row per user (created on sign-up, default Free) with `plan`, Stripe customer and subscription ids and `current_period_end`. Users can read it, never write it; only the webhook writes it, using the server-only key.
- [ ] **Pricing calls to action**: Pro and Lifetime buttons go to sign-up and then straight to checkout via `?plan=pro|lifetime`, which must survive the Google OAuth redirect.
- [ ] **Beta users**: when `ALLOWED_EMAILS` goes, they become Free; grant yourself Lifetime with a one-off SQL update.
- [ ] **Test personas** (local seed, behind `NEXT_PUBLIC_DEV_LOGIN`): Fiona Free (8 Problems), Frank Full (Free, exactly 20), Peter Pro (35), Lulu Lifetime (35), Larry Lapsed (Free, 35). They have no Stripe ids; billing is tested by buying as a fresh user in test mode.
- [ ] **Payment tests**: Vitest for the Problem limit per persona, the webhook handler (signature, replay, Pro to Lifetime, lapse) and an RLS check that a user cannot write their own `plan`.

## Product

- [x] **Problem limit enforcement**: Free stops at 20 Problems on the server, not just in the UI (database trigger; the UI detects error code `P0001` with message `problem_limit_reached`). Server-side roles (seed, import script) are exempt by design.
- [ ] **Upgrade prompts**: show the limit before it is hit and link to Pro and Lifetime.
- [ ] **Existing users over the limit**: a Lapse keeps all data; only creating new Problems is blocked (see Lapse in the glossary).
- [ ] **Demo view**: try the app without an account, with sample data and no writes to real tables. Built and merged dark (spec: `docs/specs/demo-mode.md`); tick when `DEMO_ENABLED=true` is live in production. Rollout and password rotation: `docs/runbook-demo.md`.
  - [ ] Vercel firewall rule rate-limiting `/demo` (each visit may cause a demo sign-in).
  - [ ] Analytics: skip or tag sessions carrying the `ll_demo` cookie so demo traffic does not pollute product metrics.
  - [ ] When `robots.txt` exists (see SEO below): `Disallow: /demo`.
  - [ ] Set the `DEMO_RESET_ENABLED` repository variable so the nightly `demo-reset` workflow runs.
- [ ] **First-run experience**: a new account sees useful empty states, not a blank dashboard.

## Content & marketing

- [ ] **BLOCKER: Replace the invented testimonials with real ones.** Fake reviews must never reach real customers.
- [ ] **Demo video**: record a short looping, muted video and swap it in for the demo screenshot.
- [ ] **SEO**: title, description, canonical URL, `sitemap.xml` and `robots.txt`.
- [ ] **Open Graph image**: a 1200×630 image with the slogan "The right way to LeetCode".
- [ ] **Favicon and app icons**: favicon, Apple touch icon and web manifest icons from the "L" mark.

## Legal

- [ ] **Privacy policy**: replace the placeholder text; name Supabase, Vercel, Google, Stripe and any analytics as processors.
- [ ] **Terms of service**: replace the placeholder text; cover Plans, refunds and cancellation.
- [ ] **Imprint**: legal notice with name and address, if required where the business is based.
- [ ] **Cookie consent**: list the cookies used; add a banner only if analytics or other non-essential cookies are set.
- [ ] **Data processing agreements**: sign the DPAs with Supabase, Vercel and Stripe.

## Operations

- [ ] **Transactional email**: a sender domain for leetlog.io with SPF, DKIM and DMARC; custom SMTP in Supabase.
- [ ] **Support inbox**: `support@leetlog.io` receives mail and someone reads it.
- [ ] **Analytics**: pick a privacy-friendly tool and track sign-ups and upgrades.
- [ ] **Error monitoring**: capture server and client errors with alerts.
- [ ] **Backups**: enable Supabase backups; stop the nightly CSV export committing other users' data to `exports/` in the repo.
- [ ] **Rate limiting / abuse**: limit auth, server actions and the API; check Supabase auth rate limits and CAPTCHA.
- [ ] **Accessibility pass**: keyboard use, focus states, contrast and screen-reader labels on landing, login and app.
- [ ] **Performance pass**: Lighthouse on `/home` and the dashboard; check image sizes and bundle size.
- [ ] **Security review**: RLS on every table, secret key server-only, webhook signatures verified.
