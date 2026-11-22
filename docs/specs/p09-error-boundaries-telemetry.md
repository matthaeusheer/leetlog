# P-09 Error boundaries and telemetry seam: spec

Goal: failures look deliberate and are reportable, and the user can plug in analytics and error monitoring later by touching one file. No vendor SDK, no account, nothing sent by default.

## Telemetry seam (`src/lib/telemetry/`)

- `provider.ts`: `TelemetryProvider` interface (`track`, `captureError`), `noopProvider`, `consoleProvider`, `resolveProvider(value)`. This is the single file to extend when adding Sentry/PostHog: add an adapter and a `case`.
- `index.ts`: `track(event, props?, options?)`, `captureError(error, context?)`. Both async, never throw or reject. `options.demo` skips the call.
- Provider selected by `NEXT_PUBLIC_TELEMETRY_PROVIDER` (unset = no-op; `console` = log; anything else = no-op). Documented in `.env.example`.
- Typed events: `sign_up`, `checkout_started {plan}`, `plan_upgraded {plan}`, `web_vital {name, value, rating}`. No personal data in props.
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
- Demo-session skip: `options.demo` exists; callers pass it once `ll_demo` (#32) is on main.
- Known approximations: `sign_up` is inferred from account age (rare double or missed count); `plan_upgraded` is derived from the profile read before the write (two parallel webhook events could both report); every web vital is sent individually, so add sampling in the provider adapter. Provider calls are capped at 1.5 s so a hung vendor cannot hold a response. Error messages go to the provider as-is, so a provider adapter should scrub if needed.
- Source map upload, release tagging, alerts (vendor-specific).

## Acceptance

- No env set: no network calls and no console output from telemetry.
- `NEXT_PUBLIC_TELEMETRY_PROVIDER=console`: events and errors appear in the console.
- A thrown error in a page shows the boundary, and the nav stays inside the app shell. An unknown URL shows the branded 404.
- `pnpm check` passes.
