# Tickets: launch preflight and runbook

1. **Env checks** (tracer bullet): `scripts/lib/preflight.ts` env checks + tests, CLI `pnpm preflight [--env-file --target]` printing results and exit code.
2. **Repo and remote checks**: testimonials heuristic, `--url` smoke (robots, sitemap, redirects, webhook, demo flag) with fake-fetch tests.
3. **`.env.example`**: complete and documented.
4. **Runbook**: `docs/runbook-launch.md` ordered checklist (phases: accounts and projects, database, Stripe, Vercel and domain, auth providers, email, legal and processors, monitoring and backups, go-live with preflight, rollback) + `docs/ops/dns-and-email.md`.
