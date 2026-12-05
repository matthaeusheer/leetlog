# P-06 Open sign-ups: remove private-beta messaging

## Goal
At launch anyone can sign up. Nothing in the UI calls LeetLog a private beta. The email allowlist stays supported (env var `ALLOWED_EMAILS`) for gated deployments such as staging; unset or empty means open.

## Behaviour
- `/login?error=not_allowed` shows a neutral notice: heading "This site is invite-only", body "Your account isn't on the invite list. Email support@leetlog.dev to request access." Only appears when the allowlist is set.
- `loginView` notice kind `beta` is renamed `not_allowed`.
- No auth logic changes.

## Ops
- `docs/ops/beta-users.sql`: how to grant the owner Lifetime by email, with check and verify selects; notes that everyone else is already Free and that sign-ups are enabled in the Supabase dashboard.
- `.env.example` and README describe `ALLOWED_EMAILS` as optional (leave unset in production to be open).

## Out of scope
Ticking `docs/LAUNCH.md` (P-14), the production runbook (P-13), the Supabase dashboard toggle (user).
