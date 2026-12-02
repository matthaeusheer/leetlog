# Environments and secrets

- Same code everywhere; only env variables pick the Supabase project.
- Secrets: never committed, stored only where used. Full list: [security/secrets.md](../security/secrets.md).

## Environments

| Environment | URL | Supabase | Variables from | Updated by |
|---|---|---|---|---|
| Local | `localhost:3000` | Docker stack (`supabase start`, `127.0.0.1:55321`) | `.env.development.local` | `pnpm dev` |
| PR preview | Vercel preview URL | Test project | Vercel **Preview** | push to a branch |
| [Test](../../GLOSSARY.md#deployment) | `TEST_URL` (`leetlog-test.vercel.app`, later `test.leetlog.dev`) | Test project | Vercel **Preview**, branch `main` | merge to `main` |
| [Production](../../GLOSSARY.md#deployment) | `PROD_URL` (`leetlog-prod.vercel.app`, later `leetlog.dev`) | Prod project | Vercel **Production** | published Release |

- Test and Production deploy from GitHub Actions: [ADR 0012](../adr/0012-cli-deploys-from-actions.md).
- Deploy order: check → build → migrate → seed → deploy → preflight.
- Per-environment deploy secrets: GitHub Environments `test` / `production`.

```mermaid
flowchart LR
    subgraph Laptop
      dev["pnpm dev"] -->|.env.development.local| local[(Local stack<br/>127.0.0.1:55321)]
      scripts["pnpm seed:* / import:sheet"] -->|".env.local, then<br/>.env.development.local (wins)"| local
    end
    subgraph Vercel
      preview[PR preview]
      testsite[Test site]
      prodsite[Production site]
    end
    pr["branch push"] -->|Preview vars| preview --> test[(Test project)]
    main["merge to main"] -->|deploy-test.yml| testsite --> test
    rel["publish Release"] -->|deploy-production.yml| prodsite --> prod[(Prod project)]
    nightly["demo-reset.yml"] -->|SUPABASE_DB_URL| prod
    keep["keep-alive.yml"] -->|SUPABASE_DB_URL| test
```

## `.env*` precedence (Next.js)

First match wins:

| # | Source | Note |
|---|---|---|
| 1 | `process.env` | Vercel, Actions |
| 2 | `.env.$(NODE_ENV).local` | `.env.development.local` in `next dev` |
| 3 | `.env.local` | skipped when `NODE_ENV=test` |
| 4 | `.env.$(NODE_ENV)` | |
| 5 | `.env` | |

- `next dev` → local stack (file 2 beats file 3).
- `next build` / `next start` → whatever `.env.local` points at.
- `NEXT_PUBLIC_*` is inlined into the browser bundle **at build time**.

## Local files

| File | Holds | Written by |
|---|---|---|
| `.env.development.local` | local stack keys, dev login, Demo user | `scripts/setup-local-env.sh` (from `supabase status`, prints nothing) |
| `.env.local` | optional hosted values, `ALLOWED_EMAILS` | you, from `.env.example` |
| `supabase/.env` | local Google client (`config.toml` reads it via `env()`) | you, from `supabase/.env.example` |

- All git-ignored; only the `.env.example` files are committed.
- Scripts load `.env.local` then `.env.development.local` (later wins) → local stack.
- Script against a hosted project: `node --env-file=.env.local --import tsx scripts/<script>.ts`.

## Guards

- `scripts/lib.ts` `describeTarget()`: scripts print "local stack" / "hosted project" before writing.
- `src/lib/supabase/env.ts`: clear error on a missing public variable.
- `scripts/check-secrets.mjs`: build fails on a secret-looking `NEXT_PUBLIC_` value.
- Deploy workflow: fails without `NEXT_PUBLIC_SITE_URL`, or with `NEXT_PUBLIC_DEV_LOGIN` on Production.

## Pitfalls

- Secret key in `NEXT_PUBLIC_*` → shipped to every visitor. Only the publishable key is public.
- Edited `.env*` → restart `next dev`.
- Changed a Vercel variable → redeploy (Test: merge to `main`; Production: Release).
- Vercel "Redeploy" button → skips migrations and seeds.
- Seeding → check the printed target line first.

## References

- [Next.js: Environment variables](https://nextjs.org/docs/app/guides/environment-variables)
- [Supabase: API keys](https://supabase.com/docs/guides/api/api-keys)
- [Supabase CLI: config.toml and env()](https://supabase.com/docs/guides/local-development/cli/config)
- [Vercel: Environment variables](https://vercel.com/docs/environment-variables)
- [GitHub: Secrets in Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
