# P-09 Error boundaries and telemetry seam: grill

No human was available, so skeptic and product owner/architect are both played by the agent. Answers are deliberately lean.

❓ **Q1 - Error file API**: Next 16.4 changes the error file API. What do `error.tsx` props look like here?

➡️ The docs in `node_modules/next/dist/docs/` and `error-boundary.d.ts` give `{ error, retry }`; `reset` remains only for clearing state without refetching. We use `retry()` and narrow `error` before reading `digest`.

---

❓ **Q2 - Which boundaries?**: Which boundaries are needed and do they overlap?

➡️ Four, each a different scope: `app/error.tsx` (marketing, login, everything in the root layout), `app/(app)/error.tsx` (inside the app shell, so the nav stays), `app/global-error.tsx` (root layout itself failed, own `<html>`), `app/not-found.tsx` (404, also unmatched URLs). No `(marketing)/error.tsx`; the root one is enough.

---

❓ **Q3 - global-error styling**: It renders without `globals.css` and fonts. How does it stay branded?

➡️ Inline styles only, a `<style>` block for `prefers-color-scheme`, the L mark as inline SVG, system font stack. It imports nothing from the app tree except telemetry, so a broken dependency cannot break the last-resort page.

---

❓ **Q4 - Seam shape**: What does the telemetry seam look like, and why not `console.log`?

➡️ A deep module with a two-method interface `TelemetryProvider { track, captureError }`. `index.ts` exports `track()` and `captureError()` and delegates to one provider chosen by `resolveProvider()` in `provider.ts`. To plug Sentry/PostHog later: one adapter plus one `case`. Call sites never change.

---

❓ **Q5 - No-op by default**: How is it a no-op unless env enables a provider?

➡️ `NEXT_PUBLIC_TELEMETRY_PROVIDER` (public so browser and server share it; inlined at build). Unset or unknown means no-op. Only built-in value: `console`. Unknown values never throw.

---

❓ **Q6 - Can telemetry break a request?**

➡️ No. Both functions are async, never reject, and swallow provider errors (`console.warn`). Server callers `await` them, since a serverless function may freeze before an un-awaited call finishes.

---

❓ **Q7 - Events and call sites**: Which events, where?

➡️ `sign_up`: auth callback when `user.created_at` is under 60 s old (the callback cannot otherwise tell first from repeat sign-in; a rare double count is accepted). `checkout_started {plan}`: in `checkoutUrlForCurrentUser` success path (shared by the action and `/checkout`, so it fires once). `plan_upgraded {plan}`: in the webhook after the profile write, only when the plan really changes to `pro` or `lifetime`, so Stripe retries and renewals do not count.

---

❓ **Q8 - Privacy**: Is it safe to ship events with props?

➡️ Props are typed with only `plan` (and web-vital numbers); no email, user id or free text. `captureError` context is a short `source`, the `digest` and the route path. The seam sets no cookies and sends nothing without a provider; the consent decision stays with the user when they pick a tool.

---

❓ **Q9 - Sanitised server errors**: Production Server Component errors reach the client sanitised. What does `captureError` get?

➡️ The boundaries pass `{ source, digest }`. The real server error is reported by `instrumentation.ts` `onRequestError` with route path and type. The digest is the join key. Request headers are never forwarded (cookies, tokens).

---

❓ **Q10 - Web vitals**: Where is the hook mounted and what does it cost?

➡️ A tiny client `<WebVitals />` using `useReportWebVitals` with a stable callback (the docs warn about duplicates), mounted once in the root layout, forwarding to `track("web_vital", ...)`. With the no-op provider it does almost nothing. It is a one-line change in `app/layout.tsx` (conflict risk with P-03 accepted).

---

❓ **Q11 - Demo sessions**: The package says skip `ll_demo` sessions. Is that on main?

➡️ No, `ll_demo` ships with #32. We do not invent it. The seam supports `track(event, props, { demo: true })` which is skipped; callers pass it after #32 lands. Listed under remaining work.

---

❓ **Q12 - Testing without a vendor**

➡️ Vitest unit tests: `resolveProvider` (unset, console, unknown), delegation to an injected provider, swallowing throwing/rejecting providers, non-Error normalisation, demo opt-out, and the pure "new user"/"real upgrade" helpers. Boundaries are checked with a Playwright CLI screenshot of the 404 and a forced error.
