# P-09 tickets (thin vertical slices)

1. **Telemetry seam**: provider interface, resolver, `track`/`captureError`, unit tests, `.env.example`.
2. **Branded 404 and error boundaries**: `not-found.tsx`, `error.tsx`, `(app)/error.tsx`, `global-error.tsx`, each reporting via `captureError`.
3. **Server error reporting**: `instrumentation.ts` `onRequestError` to `captureError`.
4. **Funnel events**: `sign_up`, `checkout_started`, `plan_upgraded` call sites, with pure helpers and tests for "is new user" and "is real upgrade".
5. **Web vitals**: `<WebVitals />` in the root layout forwarding to `track`.
