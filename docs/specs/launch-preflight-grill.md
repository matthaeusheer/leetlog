# Launch preflight and runbook: grill

No human was available, so the skeptic questions and the product-owner answers were both written by the agent.

**Q1. Why a script at all, when a checklist exists?** A checklist rots; the expensive launch mistakes (test Stripe key in prod, `NEXT_PUBLIC_DEV_LOGIN` set, placeholder testimonials, wrong Site URL) are mechanical. Decision: the script checks only what is machine-checkable and says so; everything else stays in the runbook.

**Q2. Where does it read env from? Will it print secrets?** `process.env`, optionally `--env-file <path>` via Node's `process.loadEnvFile`. Output names and verdicts only, never values, not even prefixes of secrets. Format checks (`sk_live_`, `whsec_`) report "has the wrong prefix", not the value.

**Q3. Which language, given the package said `.mjs`?** TypeScript run by `tsx` (already a devDependency, used by other scripts). The pure checks live in `scripts/lib/preflight.ts` so vitest (which already includes `scripts/**/*.test.ts`) tests them without network or process state; `scripts/launch-preflight.ts` is a thin CLI. `pnpm preflight` runs it.

**Q4. Does it run in CI?** No. It needs the real production env, which CI does not have. It is run by hand (or by the user before flipping DNS), with `--env-file` or `vercel env pull`. Only the unit tests run in CI.

**Q5. Test-mode Stripe in staging vs live in prod: one script, two modes?** Yes: `--target production` (default) requires `sk_live_`; `--target staging` accepts `sk_test_` and downgrades "not live" to a pass. Wrong-mode keys in production are a failure, since silently taking no money is the worst launch bug.

**Q6. The testimonials guard (P-05) is not merged. What does the check look at?** The current data file carries a "PLACEHOLDERS" header. The check fails while that marker is present in `testimonials-data.ts` and passes if the file no longer contains it or the guard module exists. It is a source-text heuristic and is labelled as such; P-05 may replace it. If the file cannot be read (script run outside the repo) it warns.

**Q7. `DEMO_ENABLED` does not exist on main (PR #32 is open). How do we check `/demo`?** Do not read an env var that may not exist. A `--demo on|off` flag states the intent, and the remote smoke test verifies `/demo` answers 200 (on) or does not answer 200 (off). Default: skipped.

**Q8. What can the remote smoke test do without logging in?** GET `/home`, `/login`, `/robots.txt`, `/sitemap.xml` expect 200; `/checkout?plan=pro` and `/account` expect a redirect to `/login` (proxy guards them); POST `/api/stripe/webhook` without a signature expects 400 (proves the route is deployed and verifying signatures; it cannot touch data); `http://` request redirects to `https://`; the other of apex/www redirects to the chosen one. `/robots.txt` and `/sitemap.xml` belong to P-03: until it merges they fail, which is correct for "ready to launch". Redirects are not followed so we see the first hop. Timeouts: 10 s each. No cookies, no state-changing request.

**Q9. How does it decide apex vs www?** From `NEXT_PUBLIC_SITE_URL` (the single source of truth that Stripe return URLs and metadata use). Must be `https`, origin only (no path, no trailing slash garbage), not localhost, not `*.vercel.app` for production. Warn if it is `www` (allowed, but then the apex must redirect).

**Q10. `ALLOWED_EMAILS` set in production?** Warn, not fail: after P-06 an empty value means open sign-ups; a non-empty one is a deliberate gate (staging). The warning states which it is.

**Q11. What about the many dashboard-only steps (Supabase, Stripe, Google, DNS, DPAs)?** Runbook: an ordered checklist with checkboxes, each step with who/where/exact values, copy-paste commands and a "verify" line. It follows the 22 leftover items, grouped in the order they must happen (some unblock others: production Supabase before Vercel env, Vercel domain before Stripe webhook URL and Google redirect, DNS before email records). Each item links its LAUNCH.md line by name. LAUNCH.md boxes are not ticked here.

**Q12. Rollback?** Vercel instant rollback for code; DB migrations are forward-only, so the runbook states: write additive migrations, back up (Supabase backup/`pg_dump`) before `db push`, and how to disable sign-ups quickly (Supabase toggle, `ALLOWED_EMAILS` set to the owner's email plus redeploy, Vercel firewall). Stripe: disable webhook endpoint, events are retried for 3 days so re-enable replays them (idempotent by `stripe_events`).

**Q13. Facts the runbook must not invent.** Anything about the demo, SEO files, telemetry etc. that is not on main is written as "once PR/package X is merged"; prices and Stripe contract come from `docs/payments.md`. Cookies/processors list comes from reading the code (session cookie, theme and timezone cookies): the runbook states what was found and says to re-verify. Vendor UI labels change, so steps name the page, not pixel paths.
