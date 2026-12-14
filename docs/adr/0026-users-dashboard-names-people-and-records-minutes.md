# The Users dashboard names people and the app records their minutes

Status: accepted. Amends ADR 0013 for two views.

## Context

- The owner wants a **LeetLog Users** dashboard: top users, how often they come back, how long they stay, so they can act on single people (reach out, unblock).
- ADR 0013 keeps emails and ids out of `insights`; Logins carry no user; nothing records time in the app.
- The owner chose: Display Name + email in Grafana, and per-user Minutes in app (Privacy Policy updated).

## Decision

| Piece | Choice |
|---|---|
| Recording | `public.user_activity_days`: one row per user per local day (Minutes in app, Visits, first/last seen). RLS on, no policies, no grants to API roles |
| Writer | `public.record_activity(tz)`, security definer, `auth.uid()`, executable by `authenticated` only; called by the app shell's heartbeat (on open, then each minute the tab is visible and used) |
| Counting | A ping ≥ 50 s after the last adds a minute; > 30 min after it adds a Visit; closer pings change nothing |
| Grafana | `insights.user_accounts` (id, email, Display Name, Plan, Seeded flag, sign-up, last sign-in, totals) and `insights.user_days` (per Usage day: Attempts, new Problems, Minutes, Visits). Counts only: no reflections, code or Problem names |
| Other `insights` views | Unchanged: still no emails or ids |

## Considered options

- **Display Name + short code, no email**: safer if a Grafana login leaks, but the owner wants to reach people.
- **Proxies only (Attempts, last sign-in)**: no tracking, but no answer to "how long" and "how often".
- **Third-party analytics**: rejected in ADR 0013.
- **A `POST /api/activity` route**: one more public endpoint; the RPC already has the session and RLS context.

## Consequences

- A leaked Grafana login (Tailscale only, read-only) now exposes emails and per-day usage counts.
- Minutes and Visits start the day this ships; Usage days before that come from Attempts and Problems.
- A user can only inflate their own numbers, at most about a minute per minute.
- Follow-ups: activity in the data export, a retention limit.
