# E2E suite

Playwright, Chromium only, against a **production build** (`next build` + `next start`) on the **local Supabase stack** (Mailpit included). Separate from Vitest.

| What | Where |
|---|---|
| Tests | `e2e/*.spec.ts` |
| Fixtures, helpers | `e2e/support/` |
| Demo user + clean-up per run | `e2e/global-setup.ts` |
| Config | `playwright.config.ts` |
| Runner | `scripts/e2e.sh` (`pnpm e2e`) |
| Mailpit reader (shared with `pnpm test:db`) | `supabase/tests/mailpit.ts` |
| CI | `e2e` job in `.github/workflows/ci.yml`: every PR, and inside "Deploy to Test" |

## Run it

```sh
devbox run db                          # local stack, once (Mailpit must not be excluded)
devbox run -- pnpm e2e                 # build, then all tests
E2E_SKIP_BUILD=1 devbox run -- pnpm e2e -g "wrong code"   # reuse the last build, one test
```

| Variable | Default | Use |
|---|---|---|
| `E2E_PORT` | `3100` | port of `next start`; pick a free one (`ss -tlnp`) |
| `E2E_SKIP_BUILD` | unset | `1` = reuse `.next` (must be a `pnpm e2e` build: `NEXT_PUBLIC_*` are baked in) |
| `E2E_CHROMIUM_PATH` | unset | a Chromium binary when the one for the locked Playwright version is not installed |
| CLI args | | passed to `playwright test` (`-g`, `--headed`, `--workers=2` …) |

```mermaid
flowchart LR
  S[supabase status] --> B[next build<br/>local URL + key] --> P[playwright test]
  P --> G[global setup:<br/>Demo user, clear screenshots]
  P --> W[next start :3100<br/>ALLOWED_EMAILS = pool<br/>DEMO_ENABLED]
  P --> T[tests] --> W
  T --> M[(Mailpit)]
  T --> D[(local DB:<br/>delete test users)]
```

- `scripts/e2e.sh` takes URL and keys from `supabase status`; they beat any `.env*` file, so a hosted project is never used.
- Builds into `.next` of the current checkout: stop `next dev` in the same worktree first.
- Workers: 1 locally, 2 in CI. Retries: CI only (1).

## Users and the allowlist

- `ALLOWED_EMAILS` is exact-match, so per-test random addresses can't be invited.
- Each worker owns a fixed pool: `e2e-w<worker>-<n>@example.test` (`e2e/support/accounts.ts`); the server's `ALLOWED_EMAILS` is the whole pool.
- `freshEmail()` hands out the worker's next address and **deletes its auth user first** (and again after the test): a fresh, throwaway user every test.
- Not-invited test: a random `uninvited-…@example.test`.
- Demo: the suite's own `e2e-demo@example.test`, new password each run (`E2E_DEMO_PASSWORD`), its own Demo data (`reset_demo(<its id>)`). It stays in the local DB, like a seed; the developer's Demo user is never touched.

## Write a test

```ts
import { expect, signInByEmailCode, test } from "./support/fixtures";

test("what the user sees", async ({ page, freshEmail, step }) => {
  const email = await freshEmail();
  await page.goto("/login");
  await signInByEmailCode(page, email, step);
  await step("dashboard");
});

// Already signed in (new user, own Dashboard):
test("…", async ({ signedInPage: { page }, step }) => { /* … */ });
```

| Fixture / helper | Gives |
|---|---|
| `freshEmail()` | allowed address, no auth user |
| `signedInPage` | `{ page, email }`, signed in by Email code, on `/` |
| `step(name)` | named screenshot of `page` |
| `emailCodeBlock(page)` | locators of the Email code block (scoped: the dev login also has an "Email" field) |
| `requestCode`, `codeFor`, `wrongCode`, `signInByEmailCode` | Email code steps; codes come from Mailpit |
| `userIdFor`, `deleteUser`, `sql`, `adminClient` (`support/stack.ts`) | local DB and Auth admin |

- Locate by role and label, `exact: true`.
- One `step()` per state a reviewer wants to see.
- Rate limits (local stack, per IP, 5 min): 30 code sends/sign-ins, 30 verifications. A run uses about 7 of each; one code per address per 60 s.

## Results

| Path | What | When |
|---|---|---|
| `e2e-results/screenshots/<file>--<test>/<nn>-<step>.png` | named step screenshots | every run |
| `e2e-results/artifacts/` | trace + screenshot of a failed test | failures |
| `e2e-results/report/` | HTML report (`pnpm exec playwright show-report e2e-results/report`) | every run |

- CI uploads `e2e-results/` as artifact `e2e-results-<attempt>` (14 days), passed or failed.
- Open a trace: `pnpm exec playwright show-trace <trace.zip>`, or drop it on trace.playwright.dev.
- Git-ignored.

## Out of scope (for now)

- Other browsers, pixel-diff baselines.
- The ad-hoc scripts `scripts/demo-smoke.mjs`, `a11y-check.mjs`, `perf-*.mjs`, `capture-showcase.mjs` stay as they are.
