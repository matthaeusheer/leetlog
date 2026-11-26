# Runbook: demo mode

Design: [`specs/demo-mode.md`](specs/demo-mode.md). Terms: **Demo**, **Demo user** in the [glossary](../GLOSSARY.md).

## Environment

| Variable | Where | Notes |
| --- | --- | --- |
| `DEMO_ENABLED` | Vercel (server) | Off unless `true`. Off: `/demo` is 404 and the landing buttons are hidden. |
| `DEMO_USER_EMAIL` | Vercel (server) | e.g. `demo@leetlog.dev`. Not a real mailbox. |
| `DEMO_USER_PASSWORD` | Vercel (server) | Long random value. Never `NEXT_PUBLIC_`, never committed or printed. |
| `SUPABASE_DB_URL` | GitHub Environment secret (`test` and `production`) | Used by the deploy pipeline, which seeds the Demo user on every deploy (`pnpm seed:demo` needs only this and `DEMO_USER_*`), by the nightly export and by *Demo Reset* (production). |
| `DEMO_RESET_ENABLED` | GitHub repository variable | `true` turns the nightly *Demo Reset* workflow on. |

## Rollout (demo ships dark)

1. Merge with `DEMO_ENABLED` unset in production. Nothing changes for users.
2. Apply the migrations (`supabase db push`).
3. Create the Demo user and its data once, from a shell that has `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`, `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` set: `./scripts/seed-demo.sh`.
4. Set `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` and `DEMO_ENABLED=true` on the Test environment (Vercel **Preview**, branch `main`); open `/demo` and click through every page (or `node scripts/demo-smoke.mjs <Test url>`).
5. Set the same three variables in production and redeploy, then set the `DEMO_RESET_ENABLED` repository variable to `true`.
6. Add the Vercel firewall rule on `/demo`, and tick "Demo view" in `docs/LAUNCH.md`.

To switch the demo off, unset `DEMO_ENABLED` (or set it to `false`) and redeploy: `/demo` returns 404 and existing `ll_demo` cookies are ignored.

## Rotating `DEMO_USER_PASSWORD`

1. Pick a new long random password.
2. Update it in Vercel (`DEMO_USER_PASSWORD`) and in the shell you seed from, then run `./scripts/seed-demo.sh` (it sets the new password on the Supabase user and resets the data).
3. Redeploy. Until then the running servers keep a cached session that stays valid until it expires (about an hour); new cold starts sign in with the env value, so do 2 and 3 back to back.

## When something looks wrong

- **"Demo unavailable" page**: the server could not sign in as the Demo user. Check `DEMO_USER_*` in Vercel against the Supabase user, and that the user exists (re-run `./scripts/seed-demo.sh`).
- **Empty demo dashboard**: the user exists but `reset_demo()` has not run. Re-run the seed, or trigger the *Demo Reset* workflow.
- **Stale-looking dates**: the nightly reset failed; check the *Demo Reset* workflow runs.
- **Demo rows in the backup**: should not happen; the nightly export excludes users with `profiles.is_demo` (see [`runbook-ops.md`](runbook-ops.md)).
