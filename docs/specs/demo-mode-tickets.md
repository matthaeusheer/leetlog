# Demo mode: tickets

Vertical slices (tracer bullets) for [`demo-mode.md`](demo-mode.md). Local only; not yet GitHub issues. Each slice is demoable and verifiable on its own. Dependency order: 1 -> 2 -> (3, 4) -> 5 -> 6 -> 7. Tickets 3 and 4 can run in parallel after 2.

## 1. Tracer: enter the demo and see a seeded dashboard (read path)

Thinnest end-to-end path: flag, demo user, server-only client, a minimal seed, same routes.

- Migration: `profiles.is_demo`, `is_demo()` function.
- `DEMO_ENABLED`, `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` in `.env.example`; `/demo` route handler sets `ll_demo=1` and redirects (404 when flag off).
- `getViewer()` and `getDemoClient()` (module-cache, refresh 5 min before expiry, retry once, "Demo unavailable" page); `requireUser()` wraps `getViewer()`; real session beats cookie.
- Minimal `reset_demo()` (a handful of Problems, Lifetime Plan) plus `scripts/seed-local.sh` running it.
- Proxy: demo cookie lets `(app)` routes through; `/account` redirects to `/`; `routeRequest` cases.

Acceptance:
- With the flag on and the local seed applied, visiting `/demo` lands on the dashboard showing the demo user's Problems, with no Supabase session cookie in the browser.
- With the flag off, `/demo` is 404.
- A signed-in user with `ll_demo` set sees their own data.
- Unit tests: `getViewer()` precedence, demo-client cache/retry/expiry, `routeRequest` demo cases.
- Depends on: none.

## 2. Database-enforced read-only (RLS) and the DB test

- Restrictive insert/update/delete policies `not public.is_demo()` on all 7 tables inside the existing RLS loop; `profiles` stays non-writable.
- DB test: demo user cannot insert/update/delete on any table (loops over the migration's table list), cannot touch `profiles`; asserts the list of functions executable by `authenticated` (`search`, `dashboard_stats`, `due_items`).

Acceptance:
- The DB test passes and fails when a table is added without the policy or a new executable function appears.
- A manual write as the demo user (psql or client) is rejected; a normal user's writes are unaffected (existing tests green).
- Depends on: 1.

## 3. Server Action guard: `requireWritableUser()` and friendly errors

- `requireWritableUser()` throwing typed `demo_readonly`; applied to every `"use server"` export, including billing actions and `/checkout`.
- UI maps `demo_readonly` to the toast "Demo is read-only. Sign up to keep your own log".
- Vitest that parses all `"use server"` files and fails on an unguarded export not on the allowlist (`search`).

Acceptance:
- Calling any write action as the demo returns `demo_readonly` and writes nothing; billing/checkout refuse the demo.
- The guard test fails if a guard is removed from any action.
- Real users unaffected (existing action tests green).
- Depends on: 2 (RLS is the safety net the guard relies on).

## 4. Banner, nav slot and exit

- `DemoProvider` / `useDemo()` fed by the `(app)` layout.
- Top banner: "You are viewing a read-only demo. [Create your free account] [Exit demo]".
- `UserMenu` slot becomes "Create account"; Sign out and Account hidden.
- `/demo/exit` clears `ll_demo` and redirects to `/home`; `/auth/callback` clears it; sign-up from the banner runs the normal flow incl. `?plan=` / `next=`.
- Demo responses carry `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`.

Acceptance:
- Banner and "Create account" visible on every app page in demo, absent for real users.
- Exit lands on `/home` with no cookie; response headers verified in a proxy test.
- Depends on: 1. Parallel with 3.

## 5. Read-only UI across the app

- Hide import, delete, billing and the Problem-limit notice for demo.
- Disable (visible, `aria-disabled`, tooltip "Read-only demo"): add-row, inline cells, Problem sheet fields, new entry, link editors.
- Tracker read-only mode (`readOnly` skips store mutations); command palette filters create entries.

Acceptance:
- Playwright smoke: enter demo, visit every nav item, no 5xx, every mutation control disabled and no write is attempted.
- Real-user UI unchanged (existing e2e green).
- Depends on: 3, 4.

## 6. Full demo seed, nightly reset and export exclusion

- Replace the minimal seed with `supabase/demo-seed.sql` / `reset_demo()`: about 30 Problems across topics, multiple Attempts, reflections, 3-4 templates, patterns, a dense link graph; dates relative to `current_date` with due items at `-1`, `+0`, `+3`.
- `scripts/seed-demo.sh` for production (creates the user with the env password, runs `reset_demo()`); `scripts/seed-local.sh` includes it.
- GitHub Action (modelled on `export.yml`) runs `reset_demo()` nightly at a quiet hour and on deploy.
- `export.yml` excludes the demo user.

Acceptance:
- Seed test: `reset_demo()` is idempotent, runs in one transaction, yields about 30 Problems with due items at the three offsets and the demo user's id unchanged.
- Dashboard looks populated in a screenshot check.
- The nightly export contains no demo rows (checked on a dry run).
- Depends on: 1 (can start after 2; shares schema).

## 7. Entry points, docs and launch gating

- Landing: secondary hero button "Try the demo" and nav link, hidden when `DEMO_ENABLED` is off; rename the landing screenshot component to `ProductShot`.
- `GLOSSARY.md`: add `Demo` and `Demo user`; short ADR "Real demo user, server-only session, restrictive RLS".
- LAUNCH.md: tick "Demo view" when live, add the Vercel firewall rule on `/demo`; note to skip/tag `ll_demo` in analytics; robots disallow for `/demo` when robots exists.
- Runbook paragraph: rotate `DEMO_USER_PASSWORD` (Supabase and Vercel, redeploy), and rollout steps (merge dark, seed, verify on preview, flip flag).

Acceptance:
- With the flag on the landing buttons start the demo; with it off they are not rendered.
- Docs reviewed against the glossary vocabulary; ADR present in `docs/adr/`.
- Depends on: 5, 6.
