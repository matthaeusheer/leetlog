# Demo mode: grill questions

Status: open, unanswered. Each question cites the code it is grounded in and gives the options I see.
Facts found: no `docs/adr/` exists; `docs/LAUNCH.md` has "Demo view: try the app without an account, with sample data and no writes to real tables" unchecked.

---

## A. Auth model and read-only enforcement

**Q1. Real shared demo user, fake session, or no DB at all?**
Every page calls `requireUser()` (`src/lib/supabase/server.ts`), and the app layout (`src/app/(app)/layout.tsx`) redirects to `/login` without a Supabase user. All queries (`features/*/queries.ts`) run through the user's JWT and RLS.
Why it matters: this one choice decides how much of the app is reused unchanged versus forked.
Options: (a) a real Supabase auth user that visitors are signed into via a server-minted session; (b) a signed "demo" cookie, with queries run through a separate server-only client scoped to the demo user_id; (c) static in-memory/JSON fixtures behind a parallel data layer.
(a) reuses all queries and RLS but is a real writable identity; (b) needs a second DB path; (c) drifts from the real schema and doubles UI code.

**Q2. How does a visitor become the demo user without a credential in the browser?**
`proxy.ts` calls `supabase.auth.getUser()` per request, and `routeRequest` is purely path + signedIn + emailAllowed.
Options: a `/demo` route handler doing `signInWithPassword` server-side with a secret password; an admin-minted OTP/magic link; a custom short-lived JWT signed with the project JWT secret (`role=authenticated`, fixed `sub`).
Why it matters: with a normal session the visitor holds a real refreshable JWT and can call PostgREST directly with the publishable key (see Q3).

**Q3. What makes it read-only against someone who bypasses the UI?**
The only boundary is RLS, and the policy is `for all ... using (user_id = auth.uid()) with check (...)` on all seven tables (`20261120000000_schema.sql`). If the demo user is a normal `authenticated` user, anyone with its JWT can insert/update/delete via PostgREST, and every Server Action (`tracker/actions.ts`, `links/actions.ts`, `knowledge/actions.ts`, ...) just calls `requireUser()` and writes.
Options: (a) a `restrictive` policy per command (`not is_demo()`, from a JWT claim or a `profiles.is_demo` flag); (b) a dedicated JWT role with SELECT-only grants; (c) UI/action-only guard (not real read-only; I would reject it).
Also decide whether the guard sits in the DB (authoritative) AND in a central `requireWritableUser()` for friendly errors, and how a new action cannot forget it (a test that every `"use server"` export is guarded?).

**Q4. Does read-only also cover writes outside the seven tables?**
`profiles` (plan, timezone), `/checkout` and `features/billing/actions.ts` (Stripe customer/portal), `/auth/signout` (would kill the shared session), `TimezoneCookie`, `import-dialog.tsx` (bulk import), the `handle_new_user` trigger.
Why it matters: which Plan does the demo user have (no limit UI, or Free 20/20 to showcase the upgrade prompts from PR #29)? Does `/checkout` refuse demo explicitly, or only fail by accident?

**Q5. One shared demo identity, or one per visitor?**
Read-only makes a shared user viable, but any missed write path becomes state visible to every visitor.
Options: shared, read-only (simple, blast radius is everyone); per-visitor ephemeral copy (allows real "try it" writes, costs storage, cleanup jobs, row budget on free tier); hybrid (shared read-only, plus client-only optimistic edits in `use-tracker-store.ts` that vanish on reload).
Is "edits that don't persist" a good feel or a confusing one?

## B. Scope: what is blocked and how the UI adapts

**Q6. Which affordances are hidden, disabled, or intercepted, and per surface or globally?**
In code: `UserMenu` (email, Account, Sign out), `/account`, billing buttons and `limit-notice.tsx`, tracker `add-row.tsx`, inline cells in `cells.tsx` and `problem-sheet.tsx`, delete confirms (`confirm.tsx`), `new-entry-button.tsx` and `import-dialog.tsx`, link editors (`editable-links.tsx`, `link-picker.tsx`), shortcuts and command palette (may offer "new problem").
Options: hide; show disabled with a "Sign up to do this" tooltip; leave clickable and intercept with a signup dialog (best conversion, needs a central hook at every mutation call site).
The tracker, an optimistic inline-edit store, is the hardest case.

**Q7. Is there a persistent "demo" banner, and what does it carry?**
The layout currently has only Nav + main. Options: slim banner with "Sign up free" and "Exit demo"; swap the avatar/user-menu slot in `Nav` for a "Create account" button; both. Where does "Exit demo" land (`/home`)? Do pages say changes are not saved?

**Q8. Same URLs with a demo session, or a `/demo/*` route group?**
`routeRequest` redirects signed-out `/` to `/home` and everything else to `/login`; `NAV_ITEMS` hrefs are absolute and `isActive` assumes them.
Options: same routes, demo detected from the session (one codebase, no link rewriting, but cache/leak risk, see Q14); `/demo/*` reusing page components (clean public-path rule, easy noindex, but every `Link`, `router.push` and `revalidatePath` needs a base path).
This is the largest effort/risk lever.

**Q9. What is the one seam telling pages they are in demo mode?**
Server components get `user` from `requireUser()`; client components (`tracker-view`, `graph-view`, `nav`) do not. A single `getViewer()` returning `{kind: "user" | "demo"}` plus a client provider is the obvious shape. Do we forbid scattered `if (demo)` branches inside features?

## C. Seed data and freshness

**Q10. What is in the demo dataset and how is it generated?**
`supabase/seed.sql` has five test personas (8-35 Problems) and `scripts/seed-local.sh` can import the owner's personal sheet; the owner's real data must never be used.
Options: promote a persona (Peter Pro, 35 Problems); a dedicated hand-curated demo seed (believable attempts, reflections, templates, patterns, a dense graph); procedural generation.
Does the demo exceed the Free limit of 20 or stay under?

**Q11. How does the data stay fresh given date-relative UI?**
Heatmap, due panel (`due-panel.tsx`, `due_items` RPC), streaks (`lib/stats.ts`) and `redo_on`/`review_on` depend on today and the viewer's timezone cookie. Static dates go stale in weeks.
Options: scheduled job (Action like `export.yml`) shifting all dates forward; seed relative to now and re-run on deploy; a "virtual today" for demo queries; manual re-seed. Who owns it, and does it run as `service_role` (exempt from the Problem-limit trigger in `20261123000000_problem_limit.sql`)?

**Q12. Where does demo data live in production and how is it deployed?**
Same Supabase project (cheapest; but `export.yml` commits every table nightly to `exports/`, so demo rows land in git, a problem LAUNCH already wants to fix) or a separate project (isolation, double migrations/env vars)?
Also: `seed.sql` creates `auth.users` with the known password `leetlog-dev-password` and must never reach prod. What is the prod seeding path?

## D. Abuse, cost, noise

**Q13. Rate limiting on an anonymous entry point.**
LAUNCH lists rate limiting as unchecked; none exists. A public demo is an unauthenticated DB-load endpoint (FTS `search`, `dashboard_stats`, graph build).
Options: per-IP limit on the demo entry route; cache demo reads (identical for everyone, so `unstable_cache`/ISR can avoid the DB); Vercel firewall; nothing for launch. If the free-tier Supabase is hammered, does it take real users down?

**Q14. Cache and session mixing between demo and real users.**
`proxy.ts` copies `Cache-Control` so no CDN stores a response with a session. With same URLs (Q8), what stops a demo shell reaching a real user or vice versa? What happens when a real signed-in user opens the demo, and when a demo visitor clicks "Sign up" (`auth/callback/route.ts` must replace the session, not link it)?

**Q15. Keeping demo out of real data, analytics, limits and the allowlist.**
The demo user's email is not in `ALLOWED_EMAILS`, so `proxy.ts` would `signOutAndRedirect` it: where is the exemption, and can a normal user abuse it? The demo user must never get a Stripe customer. Analytics (planned) must exclude demo from the signup/upgrade funnel; error monitoring should tag it; future "active users" counts must skip it.

## E. Entry points, SEO, product

**Q16. Entry points and CTAs.**
Existing: hero "Start free" (`hero.tsx`), nav Log In/Sign Up (`landing-nav.tsx`), pricing CTAs (`plans.ts`), a static screenshot component (`features/landing/demo.tsx`, LAUNCH wants a video).
Options: secondary hero button "Try the demo", replace the static section with a link, add to login page and nav. Inside the demo, which CTAs convert (banner, gated-action dialog, per-page "Create your own log")? After signing up from the demo, does the user land on a first-run page (LAUNCH item) and do `?plan=`/`next=` survive?

**Q17. SEO and indexing.**
No `robots.txt` or `sitemap.xml` yet. Options: `noindex` via metadata plus `X-Robots-Tag` on all demo pages and a robots disallow; or deliberately index a few (patterns/templates are generic content). Keep canonical at `/home`? OG tags for the demo entry?

**Q18. What does "nearly everything" exclude?**
Pages: Dashboard, Tracker, Templates (+ detail), Patterns (+ detail), Graph, Account. Account/billing is out, but should the demo illustrate the Free-limit/upgrade UI read-only? Are the command palette and shortcuts kept? The import dialog (sample paste, never saved)?

## F. Quality

**Q19. How do we prove it is really read-only?**
Existing: Vitest (e.g. `route-request.test.ts`, `limit.test.ts`) and DB tests in `supabase/tests` via `scripts/test-db.sh`.
Proposed: a DB test that the demo identity cannot insert/update/delete on all 7 tables or change `profiles.plan`; a test enumerating `"use server"` exports asserting demo rejection; `routeRequest` cases; a Playwright smoke test through every nav item asserting no mutation controls. Which are must-have for the first PR? How do future tables (the RLS loop in the schema migration) get demo coverage automatically?

**Q20. Env/config, rollout and docs.**
Needs: server-only demo credential/JWT secret (never `NEXT_PUBLIC_`; add to `.env.example`), a `DEMO_ENABLED` flag so prod/preview/local differ, local seeding so devs can run the demo (current personas are gated by `NEXT_PUBLIC_DEV_LOGIN`). Ship behind a flag off in prod until the seed is verified? Runbook for credential rotation? An ADR for the auth model (there is no `docs/adr/` yet) and GLOSSARY terms ("Demo", "Demo user"), avoiding collision with the landing page's existing `Demo` screenshot component.
