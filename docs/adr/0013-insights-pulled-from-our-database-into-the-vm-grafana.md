# Insights are pulled from our own database into the agent VM's Grafana

Status: accepted.

## Context

The owner wants a Business dashboard (Sign-ups, Logins, Customers, Revenue) and a Technical dashboard (errors, latency, availability). The agent VM already runs Grafana and VictoriaMetrics, but it is reachable only through Tailscale, so no hosted service can send data to it. Out of the box, Supabase keeps no login history in the database, Stripe offers only full secret keys through its API, Test and Production share one Stripe sandbox during the beta, and Vercel's own analytics and logs stay inside Vercel (logs for about an hour on Hobby). The telemetry seam (`src/lib/telemetry`) exists but sends nothing.

## Decision

- **The app records what the dashboards need in its own database**: a `database` telemetry provider stores events (`login`, `sign_up`, `checkout_started`, `plan_upgraded`, `web_vital`) and App errors; the Stripe webhook stores each Payment. No third-party analytics or error tracker, nothing paid.
- **Grafana pulls**: its built-in PostgreSQL data source reads a schema `insights` of views that expose no emails, user ids or other personal data, through a role that can read only those views (one login per environment, created by an operator). Metrics that are not in the database (probes of the site, Supabase's Prometheus endpoint) are pulled by a small collector on the VM into VictoriaMetrics.
- **leetlog owns its dashboards** (`ops/insights/`: collector, provisioning, dashboard JSON, install script), versioned with the views they query; agent-vm owns the platform. leetlog adds its own provisioning files and never edits agent-vm's.

## Why not the alternatives

- **Self-hosted PostHog, Plausible, Umami, GlitchTip or Sentry**: each needs a public ingest URL (the VM has none) and hundreds of MB to GBs of RAM, for features a first version does not use.
- **Reading Stripe from the VM**: needs a full Stripe secret key on the VM, and Test and Production events would have to be untangled from one sandbox. The webhook already knows which environment and profile a payment belongs to.
- **Granting Grafana the database password or the secret key**: one leaked dashboard credential would expose every row.

## Consequences

- Revenue counts Payments from the day this ships; refunds are not subtracted until the webhook records them.
- Each environment needs, once: the migration (Test on merge, Production with the next Release), one SQL statement creating its Grafana login, `NEXT_PUBLIC_TELEMETRY_PROVIDER=database` in Vercel, and `invoice.paid` on its Stripe webhook endpoint (`ops/insights/README.md`).
- `POST /api/telemetry` is a public write endpoint: it accepts only known shapes and small bodies, but rate limiting and retention are open follow-ups.
