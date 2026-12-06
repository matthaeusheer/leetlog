# Price feedback: grill

Decision record: ADR 0024.

Asked for: probe whether the price is too high. Below the pricing table: "Too high? What price would you pay? Tell me.", which opens a box; the owner gets the answer somehow (mail to `support@leetlog.dev`?).

Panel: **PM** (value, scope), **UX** (flows, states, a11y, `docs/ui-rules.md`), **Architect** (seams, data, security, ADRs). Run autonomously: the panel decided; the owner was not asked.

## Facts looked up

| Fact | Source |
| --- | --- |
| Pricing is a server component listing Free $0, Pro $5/month, Lifetime $100 once. | `src/features/landing/pricing.tsx`, `plans.ts` |
| `support@leetlog.dev` is not live yet; no transactional email provider. | `docs/LAUNCH.md`, `docs/launch-status.md` |
| App data for the owner lives in our database, read by Grafana through `insights` views. | ADR 0013, `ops/insights/README.md` |
| Server actions parse untrusted input and use the admin client for service-role writes. | `src/features/billing/actions.ts`, `src/lib/telemetry/database.ts` |

## Round 1: scope

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | How does the owner get it? | Mail was the guess; what matters is that people actually send it. | `mailto:` fails without a mail client. | Inbox not live, no email provider; ADR 0013 already has DB + Grafana. | Stored in the database, read in Grafana (ADR 0024). ⟲ revisit: email notification later. |
| 2 | Trigger? | Low-key, not a nag. | One text button below the cards, inline form (no modal). | — | "Too pricey? Tell us what you'd pay." |
| 3 | Who can send? | Everyone: visitors are the price-sensitive ones. | — | No account needed; store no identity. | Anyone; anonymous. |
| 4 | Which Plans? | Pro and Lifetime; Free has no price. | Choice of two, Pro first. | Enum. | Pro or Lifetime, default Pro. |

## Round 2: form and data

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 5 | Fields? | Price is the signal; a note says why. | Price with `$` and the Plan's cadence (`/month`, `once`); note optional. | Price in cents 0–100,000; note ≤ 500 chars. | Plan, price, optional note. 0 = "wouldn't pay". |
| 6 | States? | — | Sending disables Send; success replaces the form with "Thanks, noted."; failure keeps the values with an inline error and retry. Focus moves to the result. | Action returns `{ok}` or an error. | As UX. |
| 7 | Sender context? | Visitor vs. Free vs. paying matters. | — | Viewer kind from the session's Plan, never the user id. | `visitor`, `free`, `pro`, `lifetime`. |
| 8 | Abuse? | — | — | Strict parse, honeypot, caps, service-role-only table. Rate limiting stays open as in ADR 0013. | As Architect. |
| 9 | Dashboard? | Count and the latest answers. | — | `insights.price_feedback` view; row "Price Feedback": Price Feedback in Range, latest 50 (time, plan, price, viewer, note). | As Architect. |

## Out of scope

- Email notification, rate limiting, A/B price tests, the same form on `/account`.

## Round 3: owner review of the first build

| # | Owner asked | Decision |
| --- | --- | --- |
| 10 | A small pop-up, not an inline form. | The button opens a dialog, "What would you pay?". |
| 11 | Simpler, no cluttered buttons. | No Plan picker: a price field for Pro and one for Lifetime, either or both; a note ("Anything else?"); Send. Each price is its own row, with the note. Supersedes 4–5. |
| 12 | Gone once sent. | A cookie (`ll_price_feedback`, a year) set in the browser on success; the server leaves the button out. Closing the dialog after "Thanks, noted." hides it at once. |
