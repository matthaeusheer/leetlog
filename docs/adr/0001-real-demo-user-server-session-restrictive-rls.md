# Real demo user, server-only session, restrictive RLS

Status: accepted. Details: [`docs/specs/demo-mode.md`](../specs/demo-mode.md).

## Context

Visitors cannot judge LeetLog without signing up, and sign-up is gated. We want a click-through of the real app with realistic data, without risk to real users and without a second data layer.

## Decision

The **Demo** is a real, seeded **Demo user** (an auth user with `profiles.is_demo`, on the Lifetime Plan). A visitor gets only a plain `ll_demo` flag cookie; the server signs in as the Demo user with credentials from its environment and keeps the token in server memory (`getDemoClient`). The browser never holds a Supabase session. Queries are unchanged: they take whichever client `getViewer()` returns.

Writes are refused in the database: restrictive insert/update/delete policies (`not public.is_demo()`) on every user table. Server Actions also call `requireWritableUser()` and the UI disables editing, but only to be friendly.

## Consequences

- No `/demo/*` route tree, no custom JWT, no separate Supabase project, no parallel queries.
- A bug in app code cannot let the demo write; the worst case is reading the Demo user's own rows.
- `security definer` functions bypass policies, so a database test pins the list of functions callable by signed-in users; a new one forces a review.
- New tables must get the same restrictive policies (a database test fails otherwise).
- The Demo user's data is shared by all visitors and reset nightly (`reset_demo()`); cold-start sign-ins are cached in memory and may hit Supabase auth limits (revisit with a stored token if seen).

## Alternatives rejected

Per-visitor ephemeral copies (cost and complexity), client-side faked writes (a second behaviour to maintain), a `/demo/*` route tree (duplicated pages), a custom JWT (a secret to guard, and no gain over a server-held session).
