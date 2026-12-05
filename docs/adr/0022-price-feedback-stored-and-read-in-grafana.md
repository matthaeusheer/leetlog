# Price feedback is stored in our database and read in Grafana, not mailed

Status: accepted.

## Context

- The owner wants to know whether the prices are too high: a "Too pricey? Tell us what you'd pay." form below the pricing cards.
- The idea suggested a mail to `support@leetlog.dev`. That inbox is not live yet (`docs/LAUNCH.md`), there is no transactional email provider, and a `mailto:` link loses everyone without a mail client.
- ADR 0013: the app records what the owner reads in its own database; Grafana pulls `insights` views.

## Decision

| Piece | Choice |
|---|---|
| Where it goes | `public.price_feedback`, service role only; inserted by a server action with the secret key |
| What is kept | Plan (Pro or Lifetime), price in USD cents (0 to 1,000 USD), optional note ≤ 500 chars, the sender kind (visitor, free, pro, lifetime), time. No user id, email, IP or user agent |
| Where it is read | `insights.price_feedback` view, a **Price Feedback** row on the Business dashboard |
| Abuse | Strict parsing, a honeypot field, capped sizes. No rate limit (as `/api/telemetry`, ADR 0013) |

## Considered options

- **`mailto:support@leetlog.dev`**: zero code, but needs a mail client and a live inbox; most people would not send it.
- **Transactional email to the owner**: needs a provider and a secret; a notification can be added on top later.
- **Telemetry event**: `telemetry_events.props` is meant for small typed values, not a free-text note.

## Consequences

- The owner reads price feedback in Grafana (Tailscale only), not in a mailbox. ⟲ Revisit: notify by email once a provider exists.
- The note is free text and may hold whatever a sender types; it is shown only on the owner's dashboard.
- A public write without a rate limit: spam is possible; capped rows keep it cheap.
