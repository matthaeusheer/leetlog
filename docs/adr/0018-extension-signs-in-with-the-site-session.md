# The Extension signs in with the site's session cookie

Status: accepted.

## Context

- The Extension logs Attempts from LeetCode and NeetCode pages, so it must act as the signed-in user, with RLS as the boundary (ADR 0001's rule).
- Supabase keeps the LeetLog session in `SameSite=Lax` cookies on the LeetLog origin.
- A spike showed that a Manifest V3 extension's background requests to a host it has permission for carry those cookies, GET and POST, in Chromium and in Brave (1.100, Chromium 158).

## Decision

| Piece | Choice |
|---|---|
| Sign-in | None in the Extension: its background worker calls LeetLog with `credentials: "include"`. Logged in to LeetLog = Extension logged in. |
| Server | JSON route handlers under `/api/extension`, using the same cookie client and `requireWritableUser` as Server Actions. Signed out → 401 JSON, never a redirect. |
| CSRF | Writes only with `Origin: chrome-extension://…` and a JSON body; no CORS headers, `Cache-Control: no-store`. |
| Sign-out | LeetLog's Log out (global scope) signs the Extension out too. |
| Environment | One LeetLog origin per build (`LEETLOG_URL`), and host permission for that origin only. |

## Considered options

- **Personal access token** pasted into the Extension: a new table, hashing, rotation and revocation UI; the server would act with the service role and scope by hand, outside RLS.
- **A separate Supabase session minted for the Extension** (admin magic link, verified by the Extension): RLS intact, but tokens stored in the Extension, refresh logic, a session that survives LeetLog's Log out unless revoked, and the service key on a new path.
- **`chrome.cookies` to read the token and call Supabase directly**: needs the `cookies` permission and duplicates the Tracker's saving in the Extension.

## Consequences

- A browser that blocks LeetLog's cookies for extensions (Brave Shields "block all cookies" on leetlog.dev) leaves the Extension signed out; it says so and links to Log in.
- Any extension with host permission for LeetLog can already read its cookies; this design adds no new secret to steal.
- A Test environment build also needs the Vercel Authentication cookie, which the browser has once the owner opened `test.leetlog.dev`.
