# LeetLog

Track LeetCode attempts, keep your templates and patterns next to them, and see what's due for review, all in one small web app.

![Dashboard](docs/screenshots/dashboard-dark.png)

## Features

- **Tracker** that feels like a spreadsheet: each problem's attempts are grouped under it, every cell edits inline with colored chips and date pickers, and there's typeahead entry, sort, filters and keyboard navigation.
- **Templates** with fixed sections (signals, code examples with highlighting and a copy button, complexity, variations, pitfalls), edited in Markdown with a live preview.
- **Patterns**: decision rules, mental models and traps, next to the templates they apply to.
- **Links between anything** (problems, templates, patterns, topics), with backlinks, a fuzzy search and Topic filter on every list page (`⌘K` / `Ctrl+K` focuses the page's search) and a force-directed **graph** with a time replay.
- **Dashboard**: streaks, an activity heatmap, a difficulty ring, topic coverage and the problems due for a redo.
- **Installable** on phone and desktop from the browser: see [`docs/install.md`](docs/install.md).

![Tracker](docs/screenshots/tracker-light.png)

## Quick start

Requires [devbox](https://www.jetify.com/devbox) and Docker.

```sh
devbox shell          # Node, pnpm and the Supabase CLI
devbox run setup      # install, start local Supabase (ports 55321+), migrate, seed
devbox run dev        # http://localhost:3000
```

Log in with **Dev login**: one button per seeded test persona (Fiona Free, Frank Full, Peter Pro, Lulu Lifetime, Larry Lapsed, Newton New exactly as a new sign-up, Emil Empty with nothing; see `supabase/seed.sql`). Peter, Lulu, Larry and Newton have a full Display Name seeded; Fiona, Frank and Emil have none, so the name derived from their email shows. This form only appears locally (`NEXT_PUBLIC_DEV_LOGIN=true`).

**Reviewing rather than changing code?** `next dev` compiles on demand and reloads every open tab when it restarts, which is painful through a port forward. Serve a production build instead, with the same persona buttons:

```sh
devbox run -- pnpm demo:serve               # build, then http://localhost:3000
devbox run -- pnpm demo:serve --port 3001   # beside a running next dev
devbox run -- pnpm demo:serve --no-build    # serve the last build again
```

It listens on this machine only (forward the port, and 55321 for Supabase sign-in). `--host 0.0.0.0` exposes persona login on every interface the machine has: only use it behind a firewall. It works only with the local Supabase stack, and it needs a rerun to show code changes. Its build skips Next's type check, so run `pnpm check` (which runs tsc) before trusting a build. It is a different server for reviewing; it does not change how `next dev` behaves through a forward. See [`docs/specs/initial-load.md`](docs/specs/initial-load.md).

Optional:

```sh
pnpm import:sheet path/to/tracker.csv   # import a Google Sheet export
                                        # (set LEETLOG_SEED_CSV in .env.development.local to
                                        #  have `devbox run setup` / `pnpm seed:local` do it)
pnpm seed:neetcode                      # add the NeetCode 150 catalog (typeahead + coverage)
devbox run check                        # Biome, token guard, tsc, Vitest
devbox run -- pnpm test:db              # database tests (local stack)
devbox run -- pnpm e2e                  # E2E suite: production build + Playwright (docs/testing/e2e.md)
```

## Deploy (Supabase + Google + Vercel)

1. **Supabase**: create a project and copy the Project URL, publishable key and secret key (*Project Settings → API keys*). Run `supabase link --project-ref <ref>` and then `supabase db push`.
2. **Google OAuth**: create an OAuth client (*Web application*) in Google Cloud. Add the authorized redirect URI `https://<ref>.supabase.co/auth/v1/callback`.
3. **Supabase Auth**: under *Providers → Google*, paste the client ID and secret. Under *URL Configuration*, set the Site URL to your Vercel URL and allow `https://<your-app>/auth/callback`.
4. **Vercel**: import the repo and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). `ALLOWED_EMAILS` is optional: leave it unset for open sign-ups, or list emails to gate a deployment.
5. **Sign-ups**: keep *Auth → Allow new users to sign up* on for a public instance. For a private one, set `ALLOWED_EMAILS`, sign in once and turn the toggle off. To make yourself Lifetime, see [`docs/ops/beta-users.sql`](docs/ops/beta-users.sql).
6. **Backups (optional)**: add the GitHub secret `SUPABASE_DB_URL` (and `BACKUP_AGE_RECIPIENT` to encrypt) and the nightly Action uploads the CSVs as a 14-day workflow artifact, never to git. See [`docs/runbook-ops.md`](docs/runbook-ops.md).

The full design is in [`docs/design.md`](docs/design.md), and the concepts behind it are in [`docs/concepts/`](docs/concepts).

## Ops tools

[`ops/links-dashboard/`](ops/links-dashboard/README.md) is one page of links to every console LeetLog runs on (Supabase, Vercel, Stripe, Grafana, GitHub and more). It runs on the agent VM, not with the app, and is left out of Vercel deploys and GitHub Release archives.

## License

[MIT](LICENSE)
