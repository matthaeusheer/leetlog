# Secrets

Every secret LeetLog uses: what it is for, where it is stored, where it comes from and how to rotate it. Access in general is in [iam.md](iam.md).

## Rules

- Never commit a secret or paste it into chats, issues or logs. `.env*` files are git-ignored (except `.env.example`).
- A `NEXT_PUBLIC_` variable is public: it ships to every browser. No secret ever gets that prefix (`scripts/check-secrets.mjs` fails the build if one looks like one).
- Server code reads secrets only in `server-only` modules or route handlers (same check).
- Vercel reads variables when it builds: after changing one, deploy (Test: merge to `main`; Production: publish a release).

## Where they are stored

| Store | Holds |
|---|---|
| Vercel, project `leetlog`, Environment Variables | the app's variables, separately for **Production** and **Preview** (= Test and pull-request previews) |
| GitHub, repository secrets | the Vercel deploy credentials |
| GitHub, Environments `test` and `production` | each environment's database URL and seed passwords |
| Service dashboards | the source of each value (Supabase, Stripe, Google Cloud, Vercel) |
| Owner's password manager | the two database passwords |
| Agent VM, `~/leetlog-secrets.env` and `~/leetlog-derived.env` (mode 600) | operator copies, used by the agent to set the stores above |
| Agent VM, `/etc/leetlog-insights/secrets.env` (root, 600) and `/etc/leetlog-insights/grafana/*.password` (root:grafana, 640) | Grafana's read-only database logins ([ops/insights](../../ops/insights/README.md)) |
| Agent VM, `/etc/leetlog-insights/collector.env` (root, 600) | the Insights collector's copies of the Vercel bypass secret and the Test Supabase secret key, written by `sudo ops/insights/install.sh` from the operator files |
| Laptop, `.env.local`, `.env.development.local`, `supabase/.env` | local development only (see [environments-and-secrets.md](../concepts/environments-and-secrets.md)) |

## Secrets

| Name | Purpose | Stored in | Create at | Rotate |
|---|---|---|---|---|
| `SUPABASE_SECRET_KEY` | Server-side admin access to the database; bypasses RLS (Stripe webhook, account deletion, billing, settings) | Vercel Production (prod project) and Preview (test project); agent VM (also `/etc/leetlog-insights/collector.env`: the Insights collector reads Test's Supabase metrics with it) | Supabase, project, Project Settings, API Keys, Secret keys | Create a new secret key, update Vercel, deploy, delete the old key; update `~/leetlog-derived.env` and re-run `sudo ops/insights/install.sh` |
| `SUPABASE_DB_URL` | Migrations, seeds, Test keep-alive and Demo Reset (session pooler connection string with the database password) | GitHub Environments `test` and `production`; agent VM | Supabase, project, Connect, Session pooler | Reset the database password (next row), then update the secret |
| Database password | Part of `SUPABASE_DB_URL`; direct database login | Password manager; agent VM (`LEETLOG_DB_PROD_PW`, `LEETLOG_DB_TEST_PW`) | Set when the Supabase project is created | Supabase, project, Database Settings, Reset password; then update `SUPABASE_DB_URL` |
| Google client secret | Lets Supabase redeem Google's sign-in codes | Supabase, both projects, Authentication, Sign In / Providers, Google | Google Cloud, Google Auth Platform, Clients, `leetlog-hosted` | Add a new secret in Google, paste it into both Supabase projects, delete the old one |
| `STRIPE_SECRET_KEY` | The app calls Stripe (checkout, customer portal, customers) | Vercel Production and Preview (the same sandbox key during the beta); agent VM (`STRIPE_TEST_SECRET_KEY`) | Stripe, sandbox "LeetLog Test", Developers, API keys | Stripe, Roll key; update Vercel; deploy both environments |
| `STRIPE_WEBHOOK_SECRET` | Verifies that webhook calls come from Stripe | Vercel Preview (endpoint `leetlog-test`) and Production (endpoint `leetlog-prod`); agent VM | Stripe, Developers, Webhooks, the endpoint, Signing secret | Roll the endpoint's secret (Stripe keeps the old one valid for a while), update Vercel, deploy |
| `PERSONA_PASSWORD` | Password of the Personas on Production, used by "View as persona"; the seed sets it | Vercel Production and GitHub Environment `production` (must be equal); agent VM | Generated (32 random characters) | New value in both places, then publish a release (the seed re-sets it) |
| `DEMO_USER_PASSWORD` | The server signs in the Demo user with it; the seed sets it | Vercel Production and Preview, GitHub Environments `production` and `test` (equal per environment); agent VM | Generated (32 random characters) | New value in both places of the environment, then deploy it |
| `VERCEL_TOKEN` | The deploy workflows build and deploy with the Vercel CLI | GitHub repository secret; agent VM | Vercel, Account Settings, Tokens (`leetlog-agent-vm`, scoped to the project) | Expires as set when created. Create a new one, update the secret, delete the old one |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Lets the deploy preflight, the Stripe test webhook and the Insights collector's probe past Test's Vercel login | GitHub Environment `test`; the `leetlog-test` webhook URL in Stripe; agent VM (also `/etc/leetlog-insights/collector.env`) | Vercel, project, Settings, Deployment Protection, Protection Bypass for Automation | Regenerate, then update GitHub, the Stripe webhook URL and `~/leetlog-secrets.env`, and re-run `sudo ops/insights/install.sh` |
| Grafana database login (`INSIGHTS_<ENV>_DB_PASSWORD`) | Grafana reads the `insights` views of an environment as `insights_grafana_<env>` (member of `insights_reader`, read-only) | Agent VM, `/etc/leetlog-insights/secrets.env` and the password file Grafana reads | Generated by `ops/insights/insights_ops.py create-login <env>` (only a SCRAM verifier reaches the database) | Re-run `create-login <env>`, then `sudo ops/insights/install.sh` |
| `FEEDBACK_GITHUB_APP_PRIVATE_KEY` | The **LeetLog Feedback** GitHub App's key: the server signs a JWT with it to file Feedback as `leetlog-feedback[bot]` (ADR 0022); unset = no Feedback button | Vercel Production and Preview (PEM; escaped `
` newlines also work) | GitHub, `matthaeusheer`, Settings, Developer settings, GitHub Apps, LeetLog Feedback, Private keys | Generate a new key, update Vercel, deploy both environments, delete the old key |
| Supabase access token (`SUPABASE_TOKEN`) | Setup only: the agent read keys and auth settings | Agent VM | Supabase, Account, Access Tokens | Revoke once the setup (#172) is done |
| Local Google client (`SUPABASE_AUTH_EXTERNAL_GOOGLE_*`) | Google sign-in on the local Supabase stack | Laptop, `supabase/.env` | Google Cloud, Clients, the local client | Same as the hosted Google client |

The Personas on Test use the repository's dev password (`src/lib/dev-personas.ts`), which is public on purpose.

## Configuration (not secret)

Not secret, but stored next to the secrets. The email lists are personal data: keep them out of the repository.

| Name | Value | Stored in |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The Supabase project's URL and publishable key | Vercel Production and Preview |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | The Google OAuth client id (public; the secret stays in Supabase). Unset = redirect sign-in | Vercel Production |
| `NEXT_PUBLIC_SITE_URL` | `https://leetlog.dev` / `https://test.leetlog.dev` | Vercel Production / Preview |
| `ALLOWED_EMAILS` | Unset (open sign-ups); only an emergency stop | nowhere |
| `ADMIN_EMAILS` | Owner | Vercel Production and Preview |
| `DEMO_ENABLED`, `DEMO_USER_EMAIL` | `true`, `demo@leetlog.dev` | Vercel; the email also in the GitHub Environments |
| `NEXT_PUBLIC_DEV_LOGIN` | `true` | Vercel Preview only, never Production |
| `STRIPE_PRICE_PRO`, `STRIPE_PRICE_LIFETIME` | Price ids from the Stripe sandbox | Vercel Production and Preview |
| `FEEDBACK_GITHUB_APP_ID` | The LeetLog Feedback App's id (its settings page, "App ID") | Vercel Production and Preview |
| `FEEDBACK_GITHUB_ASSIGNEE` | GitHub login every Feedback issue is assigned to (an email per issue); unset = `matthaeusheer`, `none` = nobody | Vercel Production and Preview (only to override) |
| `FEEDBACK_GITHUB_REPO` | `owner/name` the Feedback issues go to; unset = `matthaeusheer/leetlog` | Vercel Production and Preview (only to override) |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | The Vercel team and project ids | GitHub repository secrets |
| `DEPLOY_ENABLED` | `true` switches the deploys and the Test keep-alive on | GitHub repository variable |
| `DEMO_RESET_ENABLED` | `true` switches the nightly Demo Reset on | GitHub repository variable |
| `TEST_URL`, `PROD_URL` | The `*.vercel.app` hosts until `leetlog.dev` is live | GitHub repository variables |

## If a secret leaks

1. Rotate it at its source (column *Rotate*).
2. Update every place in its *Stored in* column.
3. Deploy the affected environments.
4. For the Supabase secret key or a database password, check the Supabase logs for access you do not recognise.
