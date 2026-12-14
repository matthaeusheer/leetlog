# Security review (pre-launch)

Scope: browser headers, database privileges and RLS, secret handling, payload bounds. Spec: `docs/specs/security-hardening.md`. Written with demo mode (PR #32) in the schema.

## What is guarded automatically

| Guard | Where | Fails when |
| --- | --- | --- |
| RLS audit | `supabase/tests/rls-audit.test.ts` (`pnpm test:db`) | a table in `public` has RLS off, `anon` has any privilege, `authenticated` holds a privilege no policy backs (incl. TRUNCATE), a policy targets `anon`/`public`, a user-writable table lacks the demo read-only policies, `anon` can execute a function, or a foreign key between two user tables leaves out `user_id` |
| Same-owner references | `supabase/tests/same-owner-references.test.ts` | an insert or update can point a row at another user's Problem, Topic, Template or Attempt, or a Problem's `url` is not `http(s)` |
| Secret hygiene | `scripts/check-secrets.mjs` (`pnpm check`, CI) | a server secret is read outside a `server-only` module or route handler, in a client component, or a `NEXT_PUBLIC_` name looks like a secret |
| Webhook signature | `src/lib/stripe/verify.test.ts` | bad, missing, empty, stale or tampered signatures are accepted |
| Text limits | `src/lib/limits.test.ts`, `supabase/tests/text-limits.test.ts` | SQL and TS limits drift, or the database accepts over-long text |
| Headers | `src/lib/security-headers.test.ts` | the policy loses Supabase, Stripe form targets, frame blocking, or HSTS rules |

## Findings and fixes

1. **`anon` and `authenticated` held more table privileges than needed (fixed).** Supabase's default privileges grant API roles broad rights on new tables; the schema's "anon gets nothing" comment was only true for `profiles` and `stripe_events`. RLS already blocked every row, but `TRUNCATE` is not subject to RLS, so an `authenticated` grant on it was a latent data-wipe path. Migration `20261126000000_least_privilege.sql` revokes it and makes future tables start closed.
2. **Functions were executable by `PUBLIC` (fixed).** Postgres grants EXECUTE to everyone by default. `handle_new_user` is `SECURITY DEFINER`. Trigger functions cannot be called directly, so exposure was low, but the same migration closes all of them and re-grants only what callers need.
3. **Unbounded text columns (fixed).** `20261126000001_text_limits.sql` adds length checks (names 200, url 2048, prose 20,000, code 100,000). Over-limit writes return "That text is too long." The search query is capped at 200 characters. (The paste import was removed; see ADR 0007.)
4. **No security headers (fixed).** See below.
5. **Open redirect through `next` (fixed, PR #146).** `safeNext` refused `//` and backslashes but not control characters: `/login?next=/%09/evil.com` while signed in redirected to `https://evil.com/`, because browsers and `new URL` drop tabs and newlines. It now refuses control characters and backslashes, raw or percent-encoded, an encoded second slash, and anything that does not resolve to this site; `src/lib/auth/safe-next.test.ts` holds the cases. Every redirect to a requested destination goes through it (proxy, OAuth callback, login form); `/demo/exit` takes only a fixed list.
6. **Signed-out Server Actions reach the action (by design, PR #146).** The proxy sends signed-out page requests to `/login`, but lets a Server Action call (`POST` with `next-action`, `isServerActionRequest`) through, so a form such as the template Editor gets an answer and keeps its text instead of being navigated away. The action is then the only gate: every exported action calls `requireWritableUser()` (writes) or `readableUser()` (reads) before any database use, which `src/lib/demo/server-actions-guard.test.ts` enforces (also forbidding default exports and re-exports in `"use server"` files), and RLS scopes every row by the session either way. A user not on the allowlist is still signed out by the proxy.
   - Exception, by design: `sendPriceFeedback` (ADR 0024), anonymous. On the guard's `PUBLIC` list; admin client into the service-role `price_feedback` table only; no user id stored.
   - No rate limit (like `/api/telemetry`); strict parsing, honeypot, capped rows keep spam cheap.
7. **Link references from the browser (fixed, PR #146).** Link actions take entity kinds and ids from the client. They are checked (`isEntityRef`: a known kind and a uuid) before any query, removing a link uses `.eq` filters instead of a filter string, and the ends must exist (`refsExist`), since links have no foreign keys. A new item takes at most 200 links.

8. **References to other users' rows (fixed, #528).** Foreign-key checks run without RLS, and the keys between user tables were on the id alone: a user could point an Attempt, Problem, Template, Code example or Submission at another user's row by its id. Nothing came back readable, but the reference stood, and the Library trigger on Code examples (`security definer`) then marked the other user's Template as touched, so it stopped offering Library updates. Needed the other user's ids (uuids, never shown to anyone else). Migration `20270108000000_same_owner_references.sql` makes each key `(user_id, <ref>)` against the parent's `(user_id, id)`; the RLS audit fails for a later key without `user_id`.
   - Same migration: a Problem's `url` must be `http(s)`. It is a link in the app; React 19 blocks `javascript:` links, but the database should not rely on that. The MCP tools and the Extension check it too.

9. **Open redirect through `/oauth/authorize` (fixed, #529).** The OAuth front (ADR 0019) passed the browser on to wherever Supabase's answer pointed. Supabase answers a bad request by redirecting to the client's registered address, and its registration endpoint is public, so a client registered there directly (past our policy check in `/api/oauth/register`) turned our origin into a redirect to any site. `afterAuthorize` now passes a redirect on only to our own origin or where `judgeRedirect` allows (loopback, known clients); anything else gets a 400. `src/lib/mcp/oauth.test.ts` holds the cases.

Checked and found fine (December 2026, #527): every `security definer` function users can call filters by `auth.uid()`; filter strings built for PostgREST take only checked refs; avatars are sniffed by their bytes (no SVG); CSV cells are guarded against formulas; Markdown links are sanitised; the Extension checks the source and origin of every message; the API sends no `Access-Control-Allow-Origin`; hosted Auth needs a confirmed email before a password sign-in (so `ALLOWED_EMAILS` and `ADMIN_EMAILS` cannot be claimed by signing up); `pnpm audit` finds nothing.

Earlier: the OAuth callback's `next` is sanitised (`safeNext`); the service-role client and Stripe client are `server-only`; `DEMO_USER_PASSWORD` is only read on the server; the demo user is read-only by restrictive RLS policies (enforced in the database, not only the app); webhook processing verifies the signature over the raw body and dedupes by event id.

## Headers

Sent on every response (from `next.config.ts` via `src/lib/security-headers.ts`):

- `Content-Security-Policy-Report-Only` (switch to enforcing with `CSP_MODE=enforce`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb off).
- `Strict-Transport-Security: max-age=63072000; includeSubDomains` in production only.

CSP allows: own origin; inline scripts and styles (Next's bootstrap and the theme script are inline); images and fonts from self plus `data:`/`blob:`; `connect-src` to the Supabase project URL (http/ws derived from `NEXT_PUBLIC_SUPABASE_URL` at build time); `form-action` to Stripe Checkout and the billing portal; Google Identity Services on `/login` (`https://accounts.google.com/gsi/`: `client` script, `style`, button `frame-src`, `connect-src`); not framable itself (`frame-ancestors 'none'`); no plugins.

I ran a production build with `CSP_MODE=enforce` against the local stack and loaded the landing page, login, privacy page, demo entry and demo pages, and every signed-in page (dashboard, tracker, templates, patterns, graph, account) with a persona sign-in, in headless Chromium: no CSP violation events and no console errors or warnings. Stripe Checkout itself was not exercised (no Stripe keys here): it is a server redirect, so the CSP does not apply to the Stripe-hosted page.

## What you need to do

1. Deploy with `CSP_MODE` unset, open a preview and production in a browser with the console open, sign in, open the pricing/checkout flow and the account page. If there are no `Content-Security-Policy-Report-Only` violations, set `CSP_MODE=enforce` in Vercel and redeploy.
2. `NEXT_PUBLIC_SUPABASE_URL` must be set at build time in Vercel (it already must be for the app). Changing it later needs a rebuild, since headers are built then.
3. Run `supabase db push` for the two new migrations on the Test environment first. The text limits migration validates existing rows and aborts if any exceed a limit; check with a quick query if you imported large notes.
4. Supabase dashboard (not code): enable Auth rate limits and CAPTCHA, leaked-password protection, and email confirmation as you intend. Vercel firewall rule for `/demo` (see `docs/runbook-demo.md`).

## Residual risks and follow-ups

- **`script-src 'unsafe-inline'`**: the CSP does not stop injected inline scripts. React escapes output and the only `dangerouslySetInnerHTML` is syntax-highlighted code from Shiki, but a nonce/hash CSP (needs dynamic rendering or Next's experimental SRI) would be stronger. Decide after the performance pass.
- **No CSP report collector**: report-only violations only show in the browser console. Add `report-to` with a hosted endpoint if you want field data.
- **HSTS `preload`** is deliberately not set; it is irreversible for all subdomains.
- **Adding Stripe.js, analytics or error monitoring** (P-09) needs new CSP entries (`script-src`, `connect-src`, `frame-src`); update `src/lib/security-headers.ts` and its test with the tool.
- **No application-level rate limiting**: relies on Supabase Auth limits and Vercel's firewall.
- A fresh `supabase db reset` applies default privileges from migrations; on a hosted project, `alter default privileges` affects objects created later by the `postgres` role only.

## Notes for PR #32 (found by the code review of this stack, not changed here)

- `src/lib/demo/app-url.ts` builds redirect targets from `X-Forwarded-Host`/`Host`; prefer the request origin or `NEXT_PUBLIC_SITE_URL` (low risk behind Vercel, which sets these headers itself).
- Log-out did not clear the httpOnly `ll_demo` cookie, so a user who entered the demo before signing up lands back in the demo after logging out.
- `dropDemoSession()` is never called, so a rotated demo password leaves a dead cached token for up to an hour.
