# Email sign-in is a one-time code only: no magic link, no password

Status: accepted.

## Context

- Owner wants sign-up and login by email, next to Google.
- LeetLog is also an Installed app (ADR 0017). A link in an email opens the default browser, so the session lands there and not in the app.
- Passwords need confirmation emails, a reset flow, strength rules, and a stored credential to protect.
- Beta is invite-only (`ALLOWED_EMAILS`), and today that list is checked only after a session exists.

## Decision

| Piece | Choice |
|---|---|
| Route | **Email code**: email → 6-digit code → typed on the same page. No link, no password. |
| Sign-up vs login | One flow. First successful code = Sign-up. |
| Same email via Google | Same account (Supabase links verified identities by email). |
| Code | 6 digits, 10 min expiry, resend after 60 s, one-time-code autofill. |
| Allowlist | Checked in a server action **before** sending: an address not on the list gets no code and no auth user. |
| Mail | Supabase custom SMTP via Resend, from `noreply@leetlog.dev`, per environment. Template in `supabase/templates/`; the owner sets it and the auth settings in each hosted project (amended: the deploy does not push auth config, see `docs/runbook-launch.md` step 6). |
| Abuse | Supabase rate limits + allowlist. CAPTCHA once sign-ups open. |

```mermaid
flowchart LR
  A[Email field] --> B{Allowed?}
  B -- no --> N[Not invited yet]
  B -- yes --> C[Send code] --> D[Code field] --> E{Valid?}
  E -- no --> D
  E -- yes --> F[Session → next]
```

## Considered options

- **Magic link**: breaks the Installed app (session opens in the browser); also mail scanners can use up single-use links.
- **Email + password**: reset flow, password rules, credential storage; more to build and to protect.
- **Link and code in one email**: two paths to support and test; the link still opens the wrong place.

## Consequences

- No password exists anywhere for real users; losing access to the mailbox means losing the Email code route (Google still works if linked).
- Sign-in depends on mail delivery: SMTP outage = Email code down.
- Adding a magic link or password later needs its own ADR.
- Changing email address is out of scope.
- Seeded accounts (`@leetlog.test`) record no Sign-up or Login on any route, Google included: the business numbers leave them out anyway.
