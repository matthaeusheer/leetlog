# Demo mode: decisions

Status: decided (product owner / architect, user away). Answers `demo-mode-grill-questions.md`. Facts verified in code: all writes go through Server Actions (the browser Supabase client is used only in `login-form.tsx`); every query takes a `ServerClient`; every `(app)` page is dynamic.

## Core design

A visitor clicks "Try the demo", gets a plain `ll_demo=1` cookie and sees the **same routes** as a real user. The server reads as a **real, seeded demo user** through a server-only Supabase client whose token never reaches the browser. Writes are rejected twice: by `requireWritableUser()` in every Server Action, and authoritatively by **restrictive RLS policies** that deny insert/update/delete for the demo user. The UI hides or disables what cannot work.

## A. Auth and read-only

**Q1. Decision: (a), a real demo auth user, with no session in the browser.** Reuses every query, RLS and the schema; no parallel data layer (rejects b and c as drift and double UI). The "real writable identity" risk is removed by Q3.

**Q2. Decision: server-side sign-in, token stays on the server.** A server-only helper `getDemoClient()` signs in with `DEMO_USER_EMAIL`/`DEMO_USER_PASSWORD` (env, never `NEXT_PUBLIC_`), using a cookie-less client, and caches the session in module memory until ~5 min before expiry. The browser only has the `ll_demo` flag cookie (httpOnly, no secret: it grants nothing a visitor cannot get by clicking the button). No custom JWT minting (needs the JWT secret, more to leak).

**Q3. Decision: DB is authoritative, action guard is for friendliness.**
- Migration: `profiles.is_demo boolean default false`; `security definer` fn `is_demo()`; on all 7 tables a `as restrictive for insert|update|delete to authenticated using/with check (not public.is_demo())` policy, added in the existing RLS loop so new tables inherit it. `profiles` already has no user write policy.
- App: `requireWritableUser()` next to `requireUser()`; demo gets a typed `demo_readonly` error that the UI turns into a toast ("Demo is read-only. Sign up to keep your own log").
- Forgetting the guard: a Vitest that parses each `"use server"` file and fails if an exported function neither calls `requireWritableUser` nor is on a short read-only allowlist (`search`). Even a forgotten guard cannot write, thanks to RLS.
- Reject (c) UI-only, as the griller says.

**Q4. Decision: yes, everything is blocked.** `profiles` is not user-writable; billing actions and `/checkout` call `requireWritableUser()` so they refuse demo explicitly; `/auth/signout` is not shown, and "Exit demo" clears the cookie instead; `TimezoneCookie` still works (it is a cookie, not a write); import dialog hidden. Demo plan: **Lifetime** (no limit notices, nothing to nag). Showing the Free-limit UI is not a demo goal.

**Q5. Decision: one shared read-only user.** No per-visitor copies (storage, cleanup, row budget) and no optimistic client-only edits (confusing: edits that vanish). Blast radius is zero because writes are impossible at the DB.

## B. UI

**Q6. Decision: hide the account/billing/destructive affordances, disable editing with an explanation, one rule.**
- Hide: Account, Sign out, billing, limit notice, import, delete.
- Disable (visible, `aria-disabled`, tooltip "Read-only demo"): add-row, inline cells, problem-sheet fields, new entry, link editors.
- Reject "intercept with signup dialog at every call site" as over-engineering. A single `useDemo()` flag drives it; the toast from Q3 is the safety net.
- Tracker: render in a read-only mode (the store skips mutations when `readOnly`); no new logic beyond that flag.
- Command palette stays; "new problem" style entries are filtered when demo.

**Q7. Decision: slim banner plus nav slot.** Banner at the top: "You are viewing a read-only demo. [Create your free account] [Exit demo]". The `UserMenu` slot becomes a "Create account" button. Exit lands on `/home`. No per-page copy.

**Q8. Decision: same URLs.** No `/demo/*` tree (every `Link`, `router.push`, `revalidatePath` would need rewriting). Cache risk handled in Q14.

**Q9. Decision: `getViewer()`** returns `{kind:"user"|"demo", client, user}`; `requireUser()` becomes a thin wrapper used everywhere; the layout passes `demo` to a client `DemoProvider`. Rule: features may read `useDemo()` only for disabling controls; no data branching.

## C. Seed data

**Q10. Decision: dedicated hand-curated demo seed** (`supabase/demo-seed.sql`, ~30 Problems across topics, multiple attempts, reflections, 3-4 templates, patterns, links for a dense graph). Never the owner's data; not the dev personas. Over the Free limit is fine (Lifetime plan, written as `postgres`, exempt from the limit trigger anyway).

**Q11. Decision: dates relative to `current_date`, re-applied nightly.** The seed is a `reset_demo()` SQL function (delete the demo user's rows, reinsert with `current_date - n`), run daily by a GitHub Action modelled on `export.yml` (`SUPABASE_DB_URL`) and on each deploy. One transaction. Owner: repo maintainer; no virtual-today machinery (rejected).

**Q12. Decision: same Supabase project in prod, demo rows filtered out.** A separate project is rejected for a free-tier launch. `export.yml` queries get `where user_id <> <demo id>` (or join profiles `is_demo`). Prod creation: a script `scripts/seed-demo.sh` (not a migration) creates the user with the random env password and runs `reset_demo()`. `seed.sql` is dev only; prod never runs it.

## D. Abuse, cost, noise

**Q13. Decision: nothing special for launch beyond the global rate-limit item already in LAUNCH.** Demo reads are cheap, authenticated queries on ~30 rows. Rejected: per-visitor caching layers. Added to LAUNCH: Vercel firewall rule on `/demo`. Real users are not at risk beyond normal load; the demo user's token cache means auth is not hit per request.

**Q14. Decision: same URLs, safe by construction.** Demo responses set `Cache-Control: private, no-store` (proxy). A real session always wins over the `ll_demo` cookie, so a signed-in user never sees demo data. The cookie is cleared by `/auth/callback` and `/demo/exit`. Signing up from the demo: the visitor has no Supabase session, so there is nothing to link; the normal flow runs and `?plan=`/`next=` work as today.

**Q15. Decision:** the demo bypasses the proxy allowlist by never having a Supabase session in the browser (no exemption in `ALLOWED_EMAILS`, nothing a normal user can abuse). The demo user never gets a Stripe customer (billing actions refuse it). Analytics/monitoring: skip or tag when `ll_demo` is set; document it in the analytics item when that lands.

## E. Entry, SEO, product

**Q16. Decision:** secondary hero button "Try the demo" and a link in the landing nav; the static screenshot section stays until the video exists. After sign-up, the normal first-run flow applies. No per-page CTAs.

**Q17. Decision: noindex.** `X-Robots-Tag: noindex` on responses with the demo cookie, `/demo` in the robots disallow when robots exists. App pages are behind login anyway; no demo content is indexed deliberately.

**Q18. Decision:** all app pages except Account (redirect to `/`). Palette and shortcuts kept. Import hidden (not a sample paste). No upgrade-UI demonstration.

## F. Quality

**Q19. Must-have in the first PR:** (1) DB test: demo user cannot insert/update/delete on all 7 tables, cannot touch `profiles`; the test loops over the same table list as the migration so a new table is flagged; (2) the `"use server"` guard test; (3) `routeRequest` cases for demo; (4) one Playwright smoke test: enter demo, visit each nav item, assert no 5xx and that mutation controls are disabled. Nice-to-have later: full Playwright matrix.

**Q20. Decision:** `DEMO_ENABLED` (server env), off by default; `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` in `.env.example`; local `scripts/seed-local.sh` also runs the demo seed. Ship merged but flag off in prod until the seed is verified. Runbook paragraph for rotating the password (change in Supabase and Vercel, redeploy). Add `Demo` and `Demo user` to GLOSSARY.md (disambiguate from the landing screenshot component, rename it `ProductShot`); one short ADR for "real demo user, server-only session, RLS restrictive".

## Follow-up grill (gaps in my own answers)

1. **Server sign-in rate limits and instance fan-out.** Each serverless instance signs in once; Supabase auth limits could throttle cold starts. Resolve: module cache plus a single retry; on failure show a friendly "demo unavailable" page instead of a 500; revisit with a stored token only if it shows up in practice.
2. **Token expiry mid-request or after password rotation.** Resolve: refresh when under 5 minutes left; on auth error drop the cache and sign in once more.
3. **Reset racing live visitors.** Resolve: `reset_demo()` is one transaction (readers see old or new), run at a quiet hour; the demo user's id never changes so cached tokens stay valid.
4. **Timezone skew on relative dates** (due today vs viewer timezone). Resolve: seed due items at `current_date - 1`, `+0` and `+3` and attempts spread over the past weeks, so any timezone within a day still shows a believable dashboard; no per-viewer logic.
5. **RPCs and `security definer` functions bypass the policies.** Resolve: only `search`, `dashboard_stats` and `due_items` are callable by `authenticated` and they only read; the DB test also asserts the list of executable functions, so a new one fails the test and forces a review.

## Out of scope

- Per-visitor ephemeral copies or "try it" writes that persist or are faked client-side.
- A `/demo/*` route tree or any link rewriting.
- Custom JWT minting or a separate Supabase project.
- A signup dialog on every gated action, or per-page CTAs.
- Demonstrating the Free-limit/upgrade UI or billing in the demo.
- Rate limiting, caching layers, analytics and monitoring implementation (tracked in LAUNCH).
- Demo video, SEO files and indexing demo content.
- Any change to the real user flow, allowlist or plans.
