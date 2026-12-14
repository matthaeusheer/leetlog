# Identity and access

Who and what can reach LeetLog's accounts, services and data, and what stops everyone else. Secret values are in [secrets.md](secrets.md).

## Accounts and services

| Who | Can | Granted in | Revoke by |
|---|---|---|---|
| Owner (personal GitHub account) | Admin of the repo, merges pull requests, owns the Vercel team, the Supabase organisation "LeetLog Org", the Stripe account and the Google Cloud project | each service | – |
| Agent (`matthaeusheer-bot` on the agent VM) | Push branches, open pull requests, set repository and Environment secrets and variables. Not admin: cannot create Environments or change branch rules. Keeps operator copies of the secrets on the agent VM ([secrets.md](secrets.md)) | GitHub, repository collaborators (write) | removing the collaborator and revoking its tokens |
| Deploy workflows (GitHub Actions) | Deploy to Vercel, migrate and seed the database of their Environment | Environment `test`: branch `main`. Environment `production`: tags `v*` and branch `main` (for Demo Reset) | the Environment's branch rules, or the repository variable `DEPLOY_ENABLED` |
| The app on Vercel | Read and write every row with the Supabase secret key (server code only: Stripe webhook, account deletion, billing, settings); call Stripe | Vercel environment variables | rotating the key ([secrets.md](secrets.md)) |
| Stripe | Call `/api/stripe/webhook`, signed with the endpoint's signing secret; on Test also with the Vercel bypass secret in the URL | Stripe, Developers, Webhooks | disabling the endpoint |
| Grafana on the agent VM (`insights_grafana_test`, `insights_grafana_prod`) | Select the views in the `insights` schema (no emails, no ids), nothing else; read-only, 15 s statement timeout | `ops/insights/insights_ops.py create-login`, membership in the no-login role `insights_reader` (migration `20261227000000_insights_users.sql`) | `drop role insights_grafana_<env>;` |
| Insights collector on the agent VM (`leetlog-insights-collector.service`, a systemd dynamic user) | Read the Test Supabase project's Prometheus metrics endpoint (`/customer/v1/privileged/metrics`) with the Test secret key; load `/login` on Test (with the Vercel bypass secret) and Production. It runs no queries and writes nothing to LeetLog | `sudo ops/insights/install.sh` (`/etc/leetlog-insights/collector.env`) | `sudo ops/insights/install.sh --uninstall`, or rotating the key ([secrets.md](secrets.md)) |
| Supabase Auth | Redeem Google's sign-in codes with the Google client secret | Supabase, Authentication, Sign In / Providers, Google | rotating the Google secret |

## Users and roles in the app

| Role | Who | Can | Enforced by |
|---|---|---|---|
| Visitor | anyone signed out | Landing page, `/login`, "Try the demo" | `src/proxy.ts` sends everything else to `/login` |
| Member | a Google account that passes the gates below | Their own rows only | row-level security: every policy checks `user_id = auth.uid()` |
| Admin | `ADMIN_EMAILS` | Member, plus "View as persona" on Production | `src/lib/auth/persona-env.ts` |
| Demo user | `DEMO_USER_EMAIL`, signed in by the server | Read only | restrictive RLS policies (`public.is_demo()`) |
| Personas | seeded users `*@leetlog.test` with fixed ids | Test data for every Plan; reset on every deploy | `pnpm seed:personas` |

Database roles: `anon` has no table privileges, `authenticated` gets select/insert/update/delete through RLS, `service_role` (the secret key) bypasses RLS and is used on the server only. `supabase/tests/rls-audit.test.ts` fails if this drifts.

## Gates per environment

| Gate | Test (`leetlog-test.vercel.app`) | Production (`leetlog-prod.vercel.app`) |
|---|---|---|
| Vercel login (Deployment Protection) | yes: Vercel team members only | no |
| Google consent screen | Testing mode: test users only | must be published (In production), or only test users get past Google |
| `ALLOWED_EMAILS` | not set: everyone past the gates above | not set: anyone can sign in (set it to your own address only as an emergency stop) |
| Persona sign-in form (`NEXT_PUBLIC_DEV_LOGIN`) | yes | never |

`ALLOWED_EMAILS` only guards the UI. A signed-in user calling the API directly is stopped by RLS, which is the real boundary.

## Public repository: who can write to it

Agents read issues, comments and PRs, and the agent VM holds the operator secrets. Only collaborators may write there.

| Control | Setting | Notes |
|---|---|---|
| Issues, comments, PRs | interaction limit `collaborators_only`, 6 months | expires: renew every 6 months |
| Workflows on fork PRs | approval for all external contributors | fork PRs get no secrets anyway (`pull_request`) |
| Agent labels (`ready-for-agent`) | only collaborators can label | – |
| Forks | cannot be disabled on a personal public repo | a fork cannot write here; with the limit on, it cannot open a PR |

Apply right after making the repo public (private repos refuse both):

```sh
gh api -X PUT repos/matthaeusheer/leetlog/interaction-limits -f limit=collaborators_only -f expiry=six_months
gh api -X PUT repos/matthaeusheer/leetlog/actions/permissions/fork-pr-contributor-approval -f approval_policy=all_external_contributors
gh api repos/matthaeusheer/leetlog/interaction-limits --jq .expires_at   # renewal date
```

## Sign-in

Two flows, same session and checks (`src/lib/auth/finish-sign-in.ts`):

| Flow | When | Google's dialog names |
|---|---|---|
| ID token (Google Identity Services) | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` set (Production) | `leetlog.dev` |
| Redirect (PKCE) | not set (Test, previews, local), or Google's script blocked | `<ref>.supabase.co` |

**ID token**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as LeetLog
    participant S as Supabase Auth
    participant G as Google

    B->>B: raw nonce, SHA-256 → hashed nonce
    B->>G: Google's button (popup / FedCM), hashed nonce
    G-->>B: ID token (aud = client id, nonce = hashed)
    B->>N: POST /auth/google {credential, raw nonce}, same origin only
    N->>S: signInWithIdToken(google, token, raw nonce)
    S-->>N: session (checks signature, aud, SHA-256(raw) = nonce)
    N-->>B: session cookie, ALLOWED_EMAILS check, {redirect}
```

- `/auth/google` refuses another `Origin`: stops login CSRF (a site signing you into its account).
- The nonce stops a token being replayed in another sign-in.

**Redirect**

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as LeetLog
    participant S as Supabase Auth
    participant G as Google

    B->>S: signInWithOAuth(google) with a PKCE code challenge
    S-->>B: redirect to Google
    B->>G: sign in, consent
    G-->>B: redirect to <ref>.supabase.co/auth/v1/callback?code=…
    B->>S: GET /auth/v1/callback?code=…
    S->>G: redeem Google's code with the client secret
    S-->>B: redirect to LeetLog /auth/callback?code=…
    B->>N: GET /auth/callback
    N->>S: exchangeCodeForSession(code, PKCE verifier)
    S-->>N: access token (JWT, ~1 h) and refresh token
    N-->>B: session cookie, then ALLOWED_EMAILS check
```

- The Google client secret stays in Supabase; it never reaches the browser or the app.
- `src/proxy.ts` refreshes the session on every request with `getUser()` (never `getSession()`, which does not validate the token).
- Google's redirect URIs must match exactly: `https://<ref>.supabase.co/auth/v1/callback` per project.
- Google's Authorized JavaScript origins list where the ID-token button may run: `https://leetlog.dev` (no wildcards, so previews use the redirect flow).
- Supabase's "OAuth Server" setting is on only because the dashboard required it for Google. It makes Supabase a provider for other apps; none are registered.
