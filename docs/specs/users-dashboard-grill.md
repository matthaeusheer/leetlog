# Users dashboard: grill

Decision record: ADR 0026.

Asked for: a new Grafana dashboard "LeetLog Users" to understand users and top users: numbers, Attempts per day and their distribution, the most active users, how often they come back, how long they spend in the app. Few, clean panels; enough to act on ("make corrections").

Panel: **PM** (value, scope), **UX** (layout, states, readability), **Architect** (data, seams, security, ADRs). Run autonomously. The owner answered two questions up front:

| Owner question | Answer |
| --- | --- |
| How is a user named in Grafana? | Display Name + email |
| Record per-user minutes in the app (new tracking, Privacy Policy line)? | Yes |

## Facts looked up

| Fact | Source |
| --- | --- |
| `insights` views hide emails and ids; Grafana's login reads only them | ADR 0013, `20261227000000_insights_users.sql` |
| Telemetry events (`login`) carry no user | `20261228000000_telemetry_events.sql` |
| Supabase sessions last weeks: `last_sign_in_at` says little about how often someone comes back | Supabase Auth |
| Attempts carry `user_id`, `attempted_on` (the user's date), `created_at`; Problems, Submissions carry `user_id`, `created_at` | `20261120000000_schema.sql`, `20261231000000_submissions.sql` |
| The browser's timezone is in the `tz` cookie | `src/components/shell/timezone-cookie.tsx` |
| "Active day" = a day with an Attempt (the Streak's) | `GLOSSARY.md` |
| The RLS audit fails on any function `anon` can execute | `supabase/tests/rls-audit.test.ts` |

## Round 1: what the owner needs to see

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | Who counts? | People, not Seeded accounts. | One toggle like Business. | `seeded` flag exists. | Real users; **Seeded Accounts** Exclude (default) / Include. |
| 2 | "How often they log in"? | Logins are rare with long sessions; coming back is the signal. | — | Need per-user activity anyway. | **Visits** (a return after 30 min away) and **Usage days**; last sign-in shown in the table only. |
| 3 | "How long they spend"? | Minutes in the app per Usage day. | — | Heartbeat while visible and used. | **Minutes in app**. |
| 4 | "Problems logged per day"? | Logging in LeetLog = an Attempt. | — | `attempts.attempted_on`. | Attempts per day, and Attempts per Usage day as a distribution. New Problems in the table. |
| 5 | What is "active"? | Any real use. | — | Heartbeat has no history; Attempts do. | **Usage day**: an Attempt, a new Problem or Minutes in app that day. History before the heartbeat counts through Attempts. |
| 6 | "Make corrections"? | Act on people: who is slipping, who is stuck, did new users start. | A short "Needs Attention" row, tables with email. | All from the same views. | Activation, Slipping Away, Near the Problem Limit. |
| 7 | How many panels? | Few that answer a question each. | 5 rows, ≤ 16 panels, Title Case, descriptions on each. | Pinned by `test_dashboards.py`. | Layout below. |

## Round 2: recording activity

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 8 | Where stored? | — | — | Own DB (ADR 0013); one row per user per day, small. | `public.user_activity_days` (user, day, minutes, visits, first/last seen). RLS on, no policies, no direct grants. |
| 9 | Who writes? | — | No UI. | No new API route: a security-definer RPC with `auth.uid()`; executable by `authenticated` only. | `public.record_activity(tz)`. |
| 10 | Which day? | The user's day, like Attempts. | — | `tz` from the browser; invalid → UTC. | User's local date. |
| 11 | When does the browser ping? | — | Invisible; no effect on speed. | On open, then every 60 s while the tab is visible and used (input in the last 60 s); again when the tab becomes visible. | `ActivityHeartbeat` in the app layout. Not in the Demo. |
| 12 | Counting rules | — | — | Server-side: a ping ≥ 50 s after the last counts a minute; > 30 min after it starts a Visit. Pings closer than 50 s change nothing. | So a user can only inflate their own numbers, at most ~1/min. |
| 13 | Telemetry flag? | Always wanted. | — | Not optional telemetry; product data. | Always on (not behind `NEXT_PUBLIC_TELEMETRY_PROVIDER`). |
| 14 | Privacy | Say it plainly. | One line in "What we collect". | Deletion cascades with the account. | Privacy Policy line, date updated. |

## Round 3: data for Grafana

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 15 | Identity in views? | Owner chose Display Name + email. | — | Amend ADR 0013 for two new views only; old views unchanged. | ADR 0026. |
| 16 | Which views? | — | — | Two: one per account, one per user per Usage day; dashboard SQL stays short. | `insights.user_accounts`, `insights.user_days`. |
| 17 | Text from users? | No reflections, no code, no names of Problems. | — | Counts only. | Counts only. |

## Dashboard layout

Default range: last 30 days. Variables: Environment, Seeded Accounts.

| Row | Panels |
| --- | --- |
| **Overview** | Users · Active Today · Active (7 d) · Active (30 d) · Stickiness (avg daily active ÷ 30 d active) · Attempts in Range |
| **Engagement** | Active Users per Day · Attempts per Day |
| **Distributions** | Attempts per Usage Day · Usage Days per User in Range · Minutes in App per Usage Day |
| **Top Users** | Top Users in Range (table: Display Name, Email, Plan, Joined, Last Active, Usage Days, Visits, Minutes, Attempts, Attempts per Usage Day, Problems, Submissions) |
| **Needs Attention** | Activation of Sign-Ups in Range · Slipping Away · Near the Problem Limit |

States: an empty panel shows "No data"; Minutes and Visits panels say in their description that recording starts with this change.

## Out of scope

- Data export of activity, retention policy, per-page tracking, cohorts by week, email actions from Grafana.
