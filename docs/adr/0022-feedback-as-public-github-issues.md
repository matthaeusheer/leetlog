# Feedback is filed as public GitHub issues by the bot

Status: accepted.

## Context

- Users need one obvious way to send a bug or an idea; the owner triages in GitHub issues.
- `matthaeusheer/leetlog` is public, so anything filed there is public.
- Supabase Storage is off (ADR 0002), and Test sits behind Vercel login, so an image served by the app cannot be shown in a GitHub issue.

## Decision

| Piece | Choice |
|---|---|
| Where | A public issue on `matthaeusheer/leetlog`, labels `customer-feedback` plus `bug` / `enhancement` by kind. |
| Author | `matthaeusheer-bot`, classic token `FEEDBACK_GITHUB_TOKEN` (`public_repo`), server only. Unset → no button. |
| Identity | None in the issue: no name, email or user id. The form says it is public. |
| Screenshot | One, shrunk in the browser, committed to the `feedback-assets` branch (never merged) via the contents API; commit-pinned raw URL in the issue. |
| Limit | 5 per user per rolling 24 h, in the database (`feedback` table, service role only). |
| Demo | Never. |

## Considered options

- **Private feedback repo**: keeps text and screenshots private; rejected by the owner for now.
- **GitHub App**: narrower rights than a classic token; needs JWT minting. Revisit if the token's reach worries.
- **Screenshots in Postgres, served by a public route**: no image on Test (Vercel login); a public unauthenticated route to maintain.
- **Feedback in our database only**: no triage in GitHub; another inbox.

## Consequences

- A leaked token can write to every public repo the bot can: rotate it like other secrets (`docs/security/secrets.md`).
- Deleting an account keeps its issues; they carry no identity.
- Images on `feedback-assets` stay reachable after an issue is closed; delete them by hand if one must go.
