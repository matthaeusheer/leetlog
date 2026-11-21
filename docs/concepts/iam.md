# Identity and access in LeetLog

**Authentication** answers *who are you?*; **authorization** answers *what may you touch?* LeetLog delegates authentication to Google through Supabase Auth, using the OAuth 2.0 authorization-code flow with PKCE. The result is a Supabase session: a short-lived JWT access token and a refresh token, both stored in cookies. Authorization happens in two layers. A coarse gate in the Next.js proxy (`ALLOWED_EMAILS`) keeps strangers out of the UI. The real boundary is Postgres row-level security, where every row carries a `user_id` and every policy checks `user_id = auth.uid()`.

## The sign-in flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant N as Next.js (LeetLog)
    participant S as Supabase Auth
    participant G as Google

    B->>N: GET /login
    B->>S: signInWithOAuth({provider: google, redirectTo: /auth/callback})<br/>(supabase-js makes code_verifier, sends code_challenge)
    S-->>B: 302 to accounts.google.com (client_id, redirect_uri=…/auth/v1/callback)
    B->>G: Sign in, consent
    G-->>B: 302 to https://<ref>.supabase.co/auth/v1/callback?code=…
    B->>S: GET /auth/v1/callback?code=… (Supabase exchanges it with Google using the client secret)
    S-->>B: 302 to http://localhost:3000/auth/callback?code=<supabase auth code>
    B->>N: GET /auth/callback?code=…
    N->>S: exchangeCodeForSession(code, code_verifier from cookie)
    S-->>N: access token (JWT) + refresh token
    N-->>B: Set-Cookie sb-…-auth-token, 302 to /
    Note over N: Checks ALLOWED_EMAILS; signs out if not listed
```

There are two code exchanges. Google's code goes to **Supabase**, which holds the Google client secret. Supabase's own code goes to **LeetLog**, which proves possession of the PKCE `code_verifier`. The Google secret never reaches the browser or the Next.js app.

## What each identifier is

| Thing | What it is | Where it lives | Secret? |
|---|---|---|---|
| Google client ID | Identifies the OAuth app to Google | Supabase dashboard (hosted), `supabase/.env` (local) | No |
| Google client secret | Lets Supabase redeem Google's code | Supabase dashboard / `supabase/.env` only | **Yes** |
| Redirect URIs | Where Google may send the user back: `https://<ref>.supabase.co/auth/v1/callback`, `http://127.0.0.1:55321/auth/v1/callback` | Google Cloud console | No (but must be exact) |
| App redirect allowlist | Where Supabase may send the user back: `…/auth/callback` | Supabase *URL Configuration*, `config.toml` | No |
| Publishable key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) | Identifies the project to the API; carries no privileges of its own | Browser bundle, Vercel | No |
| Secret key (`SUPABASE_SECRET_KEY`) | Bypasses RLS; admin API | `.env.local`, scripts only | **Yes** |
| Access token (JWT) | Signed claim "user `sub` is authenticated", valid ~1h | `sb-…-auth-token` cookie | Per user |
| Refresh token | One-time token to get a new access token | Same cookie | Per user |
| `ALLOWED_EMAILS` | Email allowlist checked by `src/proxy.ts` and `src/app/auth/callback/route.ts` | Server env | No |

## How it works here

- `src/app/login/login-form.tsx` calls `supabase.auth.signInWithOAuth({ provider: "google" })`. `@supabase/ssr` stores the PKCE verifier in a cookie.
- `src/app/auth/callback/route.ts` calls `exchangeCodeForSession(code)`, then `isEmailAllowed()` from `src/lib/auth/allowlist.ts`.
- `src/proxy.ts` (Next.js 16's renamed middleware) runs on every request. It refreshes the session cookie with `supabase.auth.getUser()`, redirects signed-out visitors to `/login`, and signs out users who aren't on the allowlist.
- `src/lib/supabase/server.ts` → `requireUser()` is the per-request guard used by pages and server actions.
- Postgres sees the JWT on each request. `auth.uid()` reads its `sub` claim, and every policy in `supabase/migrations/…_schema.sql` checks `user_id = (select auth.uid())`.
- Local only: `NEXT_PUBLIC_DEV_LOGIN=true` shows an email/password form with one-click buttons for the five seeded test personas (`supabase/seed.sql`), so the app can be tested without a Google account.

## Supabase "OAuth Server" vs "Sign in with Google"

These are opposite directions:

```mermaid
flowchart LR
    subgraph A["Sign in with Google (what LeetLog uses)"]
      L1[LeetLog] -->|client of| SA1[Supabase Auth] -->|client of| G1[Google = identity provider]
    end
    subgraph B["Supabase OAuth Server (enabled, unused)"]
      X[Third-party app] -->|client of| SA2[Supabase Auth = identity provider]
    end
```

- **Sign in with Google**: Supabase is an OAuth *client* of Google. Users prove who they are to Google, and Supabase trusts that.
- **OAuth Server**: Supabase acts as an OAuth/OIDC *provider*, so other apps can "Sign in with LeetLog's Supabase". It's switched on in this project because the dashboard required it before Google could be activated. No third-party clients are registered and `/oauth/consent` isn't implemented, so it has no effect.

## Pitfalls

- **Redirect URI mismatch** (`redirect_uri_mismatch`): Google compares strings exactly. `127.0.0.1` and `localhost` are different, and so is a trailing slash.
- **Trusting `getSession()` on the server**: it reads the cookie without validating it. Use `getUser()` (or `getClaims()`), as `src/proxy.ts` does.
- **Running code between `createServerClient` and `getUser()` in the proxy** can drop refreshed cookies, and users get logged out at random.
- **Thinking the allowlist is security**: it only gates the UI. A valid JWT can call the REST API directly; RLS is what actually protects the data.
- **Leaving sign-ups on**: after your first login, disable *Allow new users to sign up*.

## References

- [RFC 6749: The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749) (§4.1 authorization code grant, §1.5 refresh tokens)
- [RFC 7636: Proof Key for Code Exchange (PKCE)](https://www.rfc-editor.org/rfc/rfc7636)
- [RFC 7519: JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519)
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
- [Supabase: Login with Google](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Supabase: Server-side auth for Next.js](https://supabase.com/docs/guides/auth/server-side/nextjs)
- [Supabase: PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow)
- [Supabase: OAuth 2.1 Server](https://supabase.com/docs/guides/auth/oauth-server)
