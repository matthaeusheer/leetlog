# Insights (Business and Technical dashboards): panel grill

The owner handed over the idea and is not available, so a panel decides: **PM** (value, scope), **UI/UX** (dashboard flows, states, readability) and **Architect** (modules, data, security, failure modes). Facts were looked up first; only decisions are recorded here. ⚠ marks decisions worth revisiting.

The idea, in the owner's words: "number of logins, number of customers, money made, etc. Like a full shop dashboard for the app ... Technical (errors) but also business ... two different dashboards ... What tools (non-paid, open-source)? Will it run on the VM as well?"

## Facts found before the panel

- The agent VM already runs Grafana 13.3 (`<vm-tailscale-ip>:3900`, Tailscale only, anonymous Viewer), VictoriaMetrics (`127.0.0.1:8428`, push via `/api/v1/import/prometheus`) and node-exporter, installed from `agent-vm` (PR #5, still open). Grafana ships the PostgreSQL data source built in. About 4.3 GB RAM is available.
- The VM is reachable only through Tailscale: Vercel, Supabase and Stripe **cannot push** to it. Everything the VM shows it must **pull**.
- The app already has a telemetry seam (`src/lib/telemetry`, spec P-09): typed events `sign_up`, `checkout_started`, `plan_upgraded`, `web_vital`, and `captureError` from `onRequestError`, the error boundaries and the webhook. The provider is a no-op: nothing is collected yet.
- Out of the box:
  - **Supabase**: `auth.users` (sign-up time, last sign-in), `profiles.plan`. `auth.audit_log_entries` is empty on hosted projects (audit logs go to Supabase Logs, reachable only with an account-wide access token). The project's Prometheus endpoint (`/customer/v1/privileged/metrics`, ~1,800 series: Postgres, PgBouncer, Auth status codes per route, CPU, memory, disk) works with the project's secret key.
  - **Stripe**: the source of truth for money, but the only keys on hand are full secret keys; restricted keys can only be made in the dashboard. Test and Production share one sandbox during the beta. `profiles` stores the Plan, not amounts. The webhook endpoints do not subscribe to `invoice.paid` (renewals).
  - **Vercel** (Hobby): Web Analytics and Speed Insights stay in Vercel's UI; runtime logs are kept about an hour; log drains are paid. No read-only tokens.
- No read-only database role exists in either project. Production must not be touched by this run.

## Round 1: what are we building, and where does the data come from

❓ **Q1 - Scope of the first version**

- PM: two dashboards, as asked. Business: Sign-ups, Logins, Customers by Plan, Revenue, checkout funnel. Technical: availability and latency, app errors, Web Vitals, database and auth health. Out: alerts, per-user drill-down, cohorts/retention, client-side analytics of page views, a public status page.
- UI/UX: one screen each, stat row on top, trends below, details last; every panel has a "No data" text instead of an empty frame.
- Architect: agreed; alerts later (Grafana alerting is switched off by agent-vm).

➡️ Decided as PM states.

---

❓ **Q2 - Which tools, paid or self-hosted?**

- PM: free and open source only, on the VM.
- Architect: no new heavy services. Considered: PostHog/Plausible/Umami self-hosted (need ClickHouse or their own Postgres and a public ingest URL the VM does not have), GlitchTip/Sentry self-hosted (~1 GB RAM, Redis, public ingest URL), Loki (no log source to feed it), Vercel/Stripe dashboards (not in one place). Chosen: **Grafana + its built-in PostgreSQL data source + VictoriaMetrics**, all already running, plus one small stdlib-Python collector (~20 MB).
- UI/UX: one place to look, linked from the agent-vm home dashboard later.

➡️ Grafana, VictoriaMetrics, one collector. It runs on the VM (Q9). Nothing paid, no new vendor.

---

❓ **Q3 - Where do business numbers come from?**

- Architect: the app's own database is the source for users, Plans, Logins and Revenue. It is already the place the app writes to, works for both environments the same way, and needs no third-party credential on the VM. Stripe stays the source of truth for money; the database keeps a copy of each payment (Q5).
- PM: fine, as long as personas and the Demo user do not inflate the numbers.
- UI/UX: show real accounts by default and say so in the panel titles ("excl. seeded accounts").

➡️ The database. **Seeded accounts** (the Personas and the Demo user; the glossary avoids "test account" for Personas) are excluded from business numbers.

---

❓ **Q4 - How is a Login counted?**

- Facts: Supabase keeps only the last sign-in per user; its audit log is not in the database.
- Architect: the telemetry seam gets a `login` event with `{ method }` (`google`, `password` for the Test/dev form, `persona` for "View as persona"), recorded on the server where possible. No user id goes with it (P-09's rule: no personal data in events). Supabase's Auth status codes (`/token`, `/callback`) are the cross-check on the Technical dashboard.
- PM: then logins of personas cannot be removed by account; by method is good enough, real users sign in with Google. Daily active *users* (distinct) is out for now.
- UI/UX: show Logins per day stacked by method.

➡️ A `login` event per successful sign-in, counted by method. ⚠ Distinct active users would need a pseudonymous id: revisit if wanted.

---

❓ **Q5 - How is Revenue counted?**

- Options: (a) the VM reads Stripe with a secret key; (b) the webhook writes each payment into a database table.
- Architect: (b). A full Stripe key on the VM is more power than a dashboard needs, and Test and Production share one sandbox, so (a) would also have to untangle environments. The webhook already verifies, deduplicates and maps events to a profile of its own environment; it records a **Payment** for a paid `checkout.session.completed` (first Pro payment, Lifetime) and for `invoice.paid` with billing reason `subscription_cycle` (Pro renewals), idempotent on the Stripe object id. Amounts in the smallest unit plus currency.
- PM: refunds are rare (Refund window); out of scope for now, listed under follow-ups. Payments before this ships are not backfilled.
- UI/UX: Revenue per day and total for the selected range, split by Plan; MRR is not shown (a guess from active Pro count would mislead).

➡️ (b). `invoice.paid` is added to the Test webhook endpoint; the Production endpoint needs the same one-click change at go-live (documented). ⚠ Refunds and backfill not handled.

---

❓ **Q6 - How are app errors and Web Vitals stored?**

- Architect: a `database` telemetry provider that writes events and errors into one table in the app's database. On the server it inserts with the admin client (a `server-only` entry point, so the secret key never reaches a bundle). Browser calls go to `POST /api/telemetry`, which accepts only known event names and error shapes, caps sizes (message 300 chars, body 2 KB), rejects other origins and never fails a page. Selected by `NEXT_PUBLIC_TELEMETRY_PROVIDER=database`; unset stays a no-op.
- Abuse: the endpoint is public. Size caps and an allowlist keep rows small; a flood is possible and accepted for now. ⚠ Rate limiting and retention (delete older than 90 days) are follow-ups.
- PM: no consent banner needed: first party, no cookies, no personal data.
- UI/UX: errors per hour by source, then a table of the latest errors (time, source, route, message, digest).

➡️ As the Architect states.

---

❓ **Q7 - How does Grafana read the database, with least privilege?**

- Architect: a migration adds a schema `insights` with **aggregate-safe views** (no emails, no user ids, no free text except error messages) and a role `insights_reader` (no login) that can only `select` those views. Each environment gets one login role in it, created once by an operator (the password cannot live in git). Grafana connects through the session pooler with that login. `anon` and `authenticated` get nothing in `insights`, and the schema is not exposed through the Data API.
- PM: Production gets the same views when the next Release ships; its login role is one SQL statement for the owner (documented, not done in this run).

➡️ As stated. Test is wired up in this run; ⚠ Production waits for a Release plus one SQL statement.

---

❓ **Q8 - Technical data that does not live in the database**

- Architect: the collector pushes to VictoriaMetrics every minute:
  - **Probes**: `GET /login` on Test (with the Vercel protection bypass header) and Production (a public page, read-only): up, status code, duration.
  - **Supabase metrics** of Test with the Test secret key, kept in a root-only env file. ⚠ It is a full key; Supabase offers nothing narrower for this endpoint. Production is not scraped until the owner decides to put a Production key on the VM.
- PM: probing Production is a read of a public page: acceptable, ~1,440 requests a day.

➡️ As stated.

---

❓ **Q9 - Does it run on the VM, and which repo owns what?**

- Architect: yes. agent-vm owns the platform (Grafana, VictoriaMetrics, its own dashboards). leetlog owns what is specific to LeetLog, versioned with the views it queries: `ops/insights/` (collector, systemd unit, Grafana provisioning, dashboards, `install.sh`). It adds its own provisioning files next to agent-vm's and never edits them, so it does not wait for agent-vm PR #5. `ops/` is excluded from releases by the links-dashboard work.
- Memory: collector capped at 30 MB; Grafana's Postgres queries are small.

➡️ As stated.

## Round 2: shape of the dashboards

❓ **Q10 - Environments**

- UI/UX: one dashboard per topic with an **Environment** selector (Test, Production) instead of four dashboards. Production shows "No data" until it is wired up.
- Architect: a data source variable for SQL panels and an `env` label for metrics.

➡️ Two dashboards, each with an Environment selector, defaulting to Test until Production is wired up.

---

❓ **Q11 - Business dashboard panels**

➡️ Stat row: Users, Customers (paid Plan), Sign-ups in range, Logins in range, Revenue in range. Then: Sign-ups per day; Logins per day by method; Users by Plan (bar); Revenue per day by Plan; Checkout funnel (checkout started vs plan upgraded) in range.

---

❓ **Q12 - Technical dashboard panels**

➡️ Stat row: Availability (24 h), p95 probe latency, Errors in range, LCP p75. Then: probe latency over time; errors per hour by source; latest errors table; Web Vitals p75 by name; Supabase: connections, database size, Auth responses by status class, CPU.

---

❓ **Q13 - Words**

➡️ Glossary gains **Customer**, **Payment**, **Revenue**, **Login**, **Sign-up**, **Seeded account**, **App error**. Dashboards use exactly these words. ADR 0013 records "insights are pulled from our own database by an aggregate-only reader, shown in the VM's Grafana".

## Assumptions (made without the owner)

- Business numbers exclude Personas and the Demo user.
- Revenue starts counting when this ships on each environment; no backfill; refunds not subtracted.
- Probing Production's public `/login` page once a minute is acceptable.
- Using the Test project's secret key for the Supabase metrics endpoint on the VM is acceptable (it is already stored there).
