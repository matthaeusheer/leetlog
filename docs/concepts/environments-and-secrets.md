# Environments and secrets

LeetLog runs against two Supabase stacks. One is a **local** stack in Docker (`supabase start`, ports 55321+) for development and automated testing. The other is the **hosted** project for real use. The same code talks to either one; only environment variables differ. Next.js decides which file wins. Secrets are values that grant power, such as the Supabase secret key, the Google client secret and the DB password. They live only where they're needed and are never committed.

## Which stack am I talking to?

```mermaid
flowchart TB
    subgraph Laptop
      dev["pnpm dev<br/>(NODE_ENV=development)"] -->|.env.development.local| local[(Local Supabase<br/>127.0.0.1:55321)]
      build["pnpm build / start<br/>(NODE_ENV=production)"] -->|.env.local| hosted[(Hosted Supabase<br/>&lt;ref&gt;.supabase.co)]
      scripts["pnpm import:sheet / seed:*"] -->|"--env-file .env.local,<br/>then .env.development.local (wins)"| local
    end
    vercel[Vercel] -->|project env vars| hosted
    gha["GitHub Action<br/>nightly export"] -->|SUPABASE_DB_URL secret| hosted
```

## `.env*` precedence in Next.js

For a given variable, Next.js uses the first source that defines it:

1. `process.env` (real environment, e.g. Vercel)
2. `.env.$(NODE_ENV).local`, so `.env.development.local` during `next dev`
3. `.env.local` (skipped when `NODE_ENV=test`)
4. `.env.$(NODE_ENV)`
5. `.env`

That's why `next dev` hits the local stack (`.env.development.local` overrides `.env.local`), while `next build` / `next start` hit the hosted project. Variables prefixed `NEXT_PUBLIC_` are **inlined into the browser bundle at build time**. Everything else stays server-side.

The scripts in `scripts/` load `--env-file .env.local --env-file .env.development.local`, and the later file wins, so they target the local stack by default. To run one against the hosted project, point it at `.env.local` only, for example `node --env-file=.env.local --import tsx scripts/import-sheet.ts file.csv`.

## Secret matrix

| Value | Laptop | Vercel | GitHub Actions | Supabase dashboard |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` / `.env.development.local` | ✓ | – | (source) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same | ✓ | CI build uses a placeholder | (source) |
| `SUPABASE_SECRET_KEY` 🔒 | `.env.local` (scripts only) | **not needed** | – | (source) |
| `ALLOWED_EMAILS` | `.env.local` | ✓ | – | – |
| `ADMIN_EMAILS` | `.env.local` | ✓ (optional) | – | – |
| `PERSONA_PASSWORD` 🔒 | `.env.local` | ✓ (with `ADMIN_EMAILS`; never `NEXT_PUBLIC_`) | – | – |
| `NEXT_PUBLIC_DEV_LOGIN` | `.env.development.local` only (and `pnpm demo:serve`, local only) | **never** | – | – |
| Google client ID | `supabase/.env` (local stack) | – | – | Auth → Providers → Google |
| Google client secret 🔒 | `supabase/.env` | – | – | Auth → Providers → Google |
| DB connection string 🔒 | (`supabase link` prompts) | – | `SUPABASE_DB_URL` secret | (source) |

`.gitignore` excludes `*.env`, `*.env.local`, `.env*` (except `.env.example`) and `supabase/.env`. `.env.example` and `supabase/.env.example` document every key without values.

## How it works here

- `supabase/config.toml` reads the Google credentials with `env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)`, so the secret stays in `supabase/.env`.
- `scripts/setup-local-env.sh` writes `.env.development.local` from `supabase status -o env` without printing values.
- `src/lib/supabase/env.ts` throws a clear error when a required public variable is missing.
- `scripts/lib.ts` → `describeTarget()` prints "local stack" or "hosted project" before any script writes, so you always know where data is going.

## Pitfalls

- **Putting the secret key in a `NEXT_PUBLIC_` variable** ships it to every visitor. Only the publishable key may be public.
- **Changing `.env*` without restarting `next dev`**: env files are read at startup.
- **Expecting `NEXT_PUBLIC_*` changes on Vercel to apply without a rebuild**: they're inlined at build time.
- **Seeding the wrong database**: check the "(local stack)/(hosted project)" line that each script prints.

## References

- [Next.js: Environment variables](https://nextjs.org/docs/app/guides/environment-variables) (load order, `NEXT_PUBLIC_` inlining)
- [Supabase: API keys](https://supabase.com/docs/guides/api/api-keys) (publishable vs secret)
- [Supabase CLI: config.toml and env()](https://supabase.com/docs/guides/local-development/cli/config)
- [Vercel: Environment variables](https://vercel.com/docs/environment-variables)
- [GitHub: Using secrets in GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
