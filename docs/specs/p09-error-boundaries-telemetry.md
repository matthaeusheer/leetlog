# P-09 Error boundaries and telemetry seam: spec

Goal: failures look deliberate and are reportable, and the user can plug in analytics and error monitoring later by touching one file. No vendor SDK, no account, nothing sent by default.

## Telemetry seam (`src/lib/telemetry/`)

- `provider.ts`: `TelemetryProvider` interface (`track`, `captureError`), `noopProvider`, `consoleProvider`, `resolveProvider(value)`. This is the single file to extend when adding Sentry/PostHog: add an adapter and a `case`.
- `index.ts`: `track(event, props?, options?)`, `captureError(error, context?)`. Both async, never throw or reject. `options.demo` skips the call.
- Provider selected by `NEXT_PUBLIC_TELEMETRY_PROVIDER` (unset = no-op; `console` = log; `database` = rows in `public.telemetry_events`; anything else = no-op). Documented in `.env.example`.
- Two entry points: `@/lib/telemetry` (client components) and `@/lib/telemetry/server` (`server-only`: route handlers, Server Actions, `instrumentation.ts`). They differ only in the `database` provider, so the secret key never reaches a client bundle.
- Typed events: `sign_up`, `login {method: google | password | persona}`, `checkout_started {plan}`, `plan_upgraded {plan}`, `web_vital {name, value, rating}`. No personal data in props.

## `database` provider (Insights, #192)

- Server: `database.ts` inserts one row per call with the admin client (`createAdminClient`), inside the seam's 1.5 s timeout; a failure is a console warning.
- Browser: `browser.ts` posts the row as JSON to `POST /api/telemetry` with `navigator.sendBeacon` (falls back to `fetch(..., { keepalive: true })`); nothing on the server side of a client module.
- `POST /api/telemetry` (public path, same origin so CSP `connect-src 'self'` covers it): answers 204 at once and inserts after the response (`after`). 403 unless the `Origin` is `NEXT_PUBLIC_SITE_URL`'s origin, or the request's own origin outside Vercel Production. Bodies over 2 KB (never read past the cap, with or without Content-Length), unknown events and malformed shapes are dropped. The browser may only send `web_vital` (LCP, INP, CLS, FCP, TTFB; numeric value; rating good / needs-improvement / poor) and `login {method: password}`; every other event is server-side and refused there. App errors: name, source required, message capped at 300 characters with email addresses replaced by `[email]` and uuids by `[id]`, digest and source capped at 100; no route from the browser (page paths may carry ids). Server-side App errors keep the route pattern (`onRequestError`), without query string, capped at 200. Requests carrying the demo cookie are dropped. Nothing about the caller is stored (no cookies, ids, IP, user agent).
- Table `public.telemetry_events` (RLS on, no policies, service role only) and the views `insights.events` and `insights.app_errors` for Grafana (migration `20261228000000_telemetry_events.sql`, ADR 0013).
- `login` is tracked in the auth callback after the allowlist check (`google`), after a successful dev sign-in form login (`password`, from the browser; not for Personas, `@leetlog.test`, which are Seeded accounts) and after "View as persona" (`persona`). Entering the Demo is not a Login.
- `captureError` normalises any thrown value to an `Error`; context is `{ source, digest?, route? }`.

## Boundaries

- `app/error.tsx`, `app/(app)/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`. Next 16.4 API: `{ error, retry }`.
- Calm copy, no stack traces; the digest shown small as "Reference" so users can quote it.
- Actions: "Try again" (`retry`) and a link home (`/home` in root boundaries, `/` in the app shell).
- Each boundary calls `captureError` once per error in an effect.
- `instrumentation.ts` exports `onRequestError` calling `captureError` (path and route type only).

## Wiring

- `sign_up`: auth callback, new user (account younger than 60 s).
- `checkout_started`: `features/billing/server.ts` after a Checkout URL was created.
- `plan_upgraded`: Stripe webhook after the profile write, only for a real change to `pro` or `lifetime`.
- `<WebVitals />` in the root layout.

## Out of scope / remaining

- Choosing and configuring a vendor (user; LAUNCH.md items 19, 20) and the consent banner decision (item 15).
- Demo-session skip: `options.demo` exists; callers pass it once `ll_demo` (#32) is on main. The telemetry route already drops requests carrying the demo cookie.
- Known approximations: `sign_up` is inferred from account age (rare double or missed count); `plan_upgraded` is derived from the profile read before the write (two parallel webhook events could both report); every web vital is sent individually, so add sampling in the provider adapter. Provider calls are capped at 1.5 s so a hung vendor cannot hold a response. Error messages go to the provider as-is, so a provider adapter should scrub if needed.
- Source map upload, release tagging, alerts (vendor-specific).

## Acceptance

- No env set: no network calls and no console output from telemetry.
- `NEXT_PUBLIC_TELEMETRY_PROVIDER=console`: events and errors appear in the console.
- A thrown error in a page shows the boundary, and the nav stays inside the app shell. An unknown URL shows the branded 404.
- `pnpm check` passes.
