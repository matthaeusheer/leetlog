# Spec: Demo mode

Status: ready for tickets. Source of decisions: [`demo-mode-decisions.md`](demo-mode-decisions.md) (Q1-Q20 and the follow-up grill; referenced below as Qn). Terms follow [`GLOSSARY.md`](../../GLOSSARY.md). Closes the LAUNCH item "Demo view".

## Problem

A visitor to leetlog.dev cannot judge the product without signing up, and sign-up is gated (private beta, Google OAuth). The landing page only shows static screenshots. We want visitors to click through the real app, with realistic data, before creating an account, without any risk to real users' data and without building a parallel data layer.

## Goals

- One click ("Try the demo") puts a visitor in the real app, on the same routes as a signed-in user, showing a believable, populated log.
- The demo is read-only, enforced by the database, not just the UI.
- No parallel data layer, no `/demo/*` route tree, no change to the real user flow, allowlist or Plans.
- A visitor can leave the demo and sign up at any moment through the normal flow.
- The demo data stays fresh (dates relative to today) without manual work.
- Demo mode ships dark: merged, flag off in production until the seed is verified.

## Non-goals

(From "Out of scope" in the decisions doc.)

- Per-visitor ephemeral copies, or writes that persist or are faked client-side.
- A `/demo/*` route tree or link rewriting; a custom JWT; a separate Supabase project.
- A signup dialog on every gated action, or per-page CTAs.
- Demonstrating the Problem limit, upgrade UI or billing.
- Rate limiting, caching layers, analytics and monitoring implementation (tracked in LAUNCH).
- Demo video, SEO files, indexing demo content.

## Design

### Overview

A visitor clicks "Try the demo" and gets a plain `ll_demo=1` cookie (httpOnly, no secret: it grants nothing a visitor could not get by clicking the button). The server then reads as a real, seeded **demo user** (a Supabase auth user with `profiles.is_demo = true` and the Lifetime Plan) through a server-only Supabase client. The token never reaches the browser; the browser never has a Supabase session (Q1, Q2).

### Viewer abstraction (Q9)

- `getViewer()` returns `{ kind: "user" | "demo", client, user }`. A real session always wins over the `ll_demo` cookie (Q14).
- `requireUser()` becomes a thin wrapper over `getViewer()` and keeps its call sites. Queries keep taking a `ServerClient`; nothing branches on demo in data code.
- `requireWritableUser()` sits next to it: same result, but throws a typed `demo_readonly` error for the demo viewer.
- The `(app)` layout passes `demo` to a client `DemoProvider`; `useDemo()` is allowed only for disabling controls, never for data branching.

### Demo client (Q2, follow-up 1 and 2)

`getDemoClient()` (server-only) signs in with `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` using a cookie-less client and caches the session in module memory until about 5 minutes before expiry. One retry on failure. On an auth error mid-request the cache is dropped and a sign-in is tried once more. If it still fails, the visitor sees a friendly "Demo unavailable" page, not a 500.

### Entry and exit (Q7, Q8, Q14, Q16)

- `/demo` (route handler) checks `DEMO_ENABLED`, sets `ll_demo=1` and redirects to the app home. With the flag off it responds 404.
- `/demo/exit` clears the cookie and redirects to `/home`. `/auth/callback` also clears it.
- Landing page: secondary hero button "Try the demo" and a landing-nav link. The static screenshot section stays; the landing screenshot component is renamed `ProductShot` to free the word "Demo".
- Banner at the top of the app: "You are viewing a read-only demo. [Create your free account] [Exit demo]". The `UserMenu` slot becomes a "Create account" button. No per-page copy.

### Write protection (Q3, Q4)

Two layers; the database is authoritative.

1. **Database.** Migration adds `profiles.is_demo boolean not null default false`, a `security definer` function `public.is_demo()`, and on all 7 user tables a restrictive policy for insert, update and delete `to authenticated` with `using / with check (not public.is_demo())`, added inside the existing RLS loop so new tables inherit it. `profiles` already has no user write policy.
2. **Application.** Every Server Action calls `requireWritableUser()` and the UI turns `demo_readonly` into a toast ("Demo is read-only. Sign up to keep your own log"). Billing actions and `/checkout` call it too, so they refuse the demo explicitly; the demo user never gets a Stripe customer.

A Vitest parses each `"use server"` file and fails if an exported function neither calls `requireWritableUser` nor is on a short read-only allowlist (`search`). A forgotten guard still cannot write, because of RLS.

### UI behaviour (Q6, Q18)

One rule: hide account, billing and destructive affordances; disable editing with an explanation.

- **Hidden:** Account (redirects to `/`), Sign out (replaced by "Exit demo"), billing, Problem-limit notice, import, delete.
- **Disabled** (visible, `aria-disabled`, tooltip "Read-only demo"): add-row, inline cells, Problem sheet fields, new entry, link editors.
- **Tracker:** a read-only mode; the store skips mutations when `readOnly`.
- **Command palette and shortcuts stay;** entries that create things are filtered when demo.
- The demo Plan is Lifetime, so no limit notices or upgrade prompts appear.
- `TimezoneCookie` keeps working (a cookie, not a write).

### Seed data (Q10, Q11, Q12, follow-up 3-5)

- `supabase/demo-seed.sql` defines `reset_demo()`: in one transaction, delete the demo user's rows and reinsert about 30 hand-curated Problems across topics, with multiple Attempts, reflections, 3-4 templates, patterns and links for a dense graph. Never the owner's data and not the dev personas.
- Dates are relative to `current_date`. Due items sit at `current_date - 1`, `+0` and `+3` and Attempts are spread over the past weeks, so any viewer timezone within a day still sees a believable dashboard.
- The demo user's id never changes, so cached tokens survive a reset.
- Re-applied nightly by a GitHub Action modelled on `export.yml` (`SUPABASE_DB_URL`) at a quiet hour, and on each deploy.
- Same Supabase project in production. `scripts/seed-demo.sh` (not a migration) creates the auth user with the random env password and runs `reset_demo()`; `scripts/seed-local.sh` also runs the demo seed locally. `seed.sql` stays dev-only.
- The nightly `export.yml` excludes the demo user (`where user_id <> <demo id>` or a join on `profiles.is_demo`).
- Callable functions: only `search`, `dashboard_stats` and `due_items` are executable by `authenticated`, and they only read.

### Cache and indexing (Q14, Q17)

Responses with the demo cookie get `Cache-Control: private, no-store` and `X-Robots-Tag: noindex` from the proxy. `(app)` pages are already dynamic. `/demo` is added to the robots disallow when robots exists.

### Proxy (Q15)

The demo bypasses the `ALLOWED_EMAILS` allowlist by never having a browser Supabase session; there is no email exemption. `routeRequest` gains demo cases: with `ll_demo` and no session, `(app)` routes are allowed and `/account` redirects to `/`; with a session the cookie is ignored.

## User stories

1. As a visitor, I click "Try the demo" on the landing page and see a populated dashboard without signing up.
2. As a visitor, I browse Problems, a Problem sheet, the tracker, templates, patterns and the graph like a real user.
3. As a visitor, when I try to edit something I see the control disabled with a "Read-only demo" explanation, or a toast if I reach a write anyway.
4. As a visitor, I see a banner at all times that this is a demo, with a clear way to create my account or exit.
5. As a visitor, I exit the demo and land on `/home`; I can sign up through the normal flow, including `?plan=` and `next=`.
6. As a signed-in user with a stale `ll_demo` cookie, I always see my own data, never the demo.
7. As the maintainer, I can switch the demo on or off with `DEMO_ENABLED` without a deploy of code changes.
8. As the maintainer, I trust that a bug in app code cannot let the demo user modify data, because the database refuses.
9. As the maintainer, I get fresh relative dates every day without touching the seed.
10. As the maintainer, I can rotate the demo password with a documented runbook.

## Security model

- **Identity.** A real auth user, but its credentials and token live only in server env and server memory. The browser holds only the `ll_demo` flag, which is not a secret and not a credential.
- **Writes.** Denied in the database by restrictive RLS for `is_demo()` users on all 7 tables; `profiles` has no user write policy. Application guards are for friendliness only.
- **Blast radius.** Even a total app-layer bypass could only read the demo user's own rows, and could not write. Real users' rows are protected by the existing per-user RLS.
- **Functions.** `security definer` functions bypass policies, so the executable-function list is asserted by a test; a new function fails the test and forces review.
- **Billing.** No Stripe customer for the demo user; billing actions and `/checkout` refuse it.
- **Real session wins.** A signed-in user is never shown demo data; demo cookie cleared on `/auth/callback` and `/demo/exit`.
- **Secrets.** `DEMO_USER_PASSWORD` is never `NEXT_PUBLIC_`, never committed, never printed.
- **Caching.** Demo responses are `private, no-store`, so no shared cache can serve demo content to a real user or vice versa.
- **Failure mode.** Auth failure for the demo client degrades to a "Demo unavailable" page.

## Test plan

First PR must-haves (Q19):

1. **DB test:** as the demo user, insert, update and delete are denied on every user table, and `profiles` is untouched. The test loops over the same table list as the migration so a new table is flagged. It also asserts the list of functions executable by `authenticated`.
2. **Guard test:** Vitest over every `"use server"` file as described above.
3. **`routeRequest` cases** for demo: allowed without session, `/account` redirect, session beats cookie, flag off.
4. **Playwright smoke:** enter demo, visit every nav item, assert no 5xx and that mutation controls are disabled.

Also: unit tests for `getViewer()` precedence and the demo-client cache (expiry, retry, drop on auth error); a seed test that `reset_demo()` is idempotent, produces about 30 Problems and has due items at `-1`, `+0`, `+3` days. Later: full Playwright matrix.

## Rollout and env vars

| Variable | Where | Notes |
| --- | --- | --- |
| `DEMO_ENABLED` | server env | Off by default. `/demo` returns 404 and the landing button is hidden when off. |
| `DEMO_USER_EMAIL` | server env | Added to `.env.example`. |
| `DEMO_USER_PASSWORD` | server env | Added to `.env.example`. Random in production. Never `NEXT_PUBLIC_`. |
| `SUPABASE_DB_URL` | GitHub secret | Already used by `export.yml`; reused for the nightly reset. |

Steps:

1. Merge all tickets with `DEMO_ENABLED` unset in production.
2. Apply the migration; run `scripts/seed-demo.sh` against production; verify the seed by hand with the flag on in a preview.
3. Set `DEMO_ENABLED=true` in production.
4. LAUNCH additions: Vercel firewall rule on `/demo`; tick "Demo view"; analytics item notes to skip or tag `ll_demo`.
5. Runbook: to rotate the password, change it in Supabase and in Vercel, then redeploy.

Docs: add `Demo` and `Demo user` to `GLOSSARY.md`; one short ADR "Real demo user, server-only session, restrictive RLS".

## Open risks (accepted)

- Cold-start sign-ins may hit Supabase auth limits; mitigated by the module cache and retry, revisit with a stored token if observed.
- A reset races live visitors only within one transaction (readers see old or new).
