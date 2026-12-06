# Feedback is filed as public GitHub issues by a GitHub App

Status: accepted.

## Context

- Users need one obvious way to send a bug or an idea; the owner triages in GitHub issues.
- `matthaeusheer/leetlog` is public, so anything filed there is public.
- Supabase Storage is off (ADR 0002), and Test sits behind Vercel login, so an image served by the app cannot be shown in a GitHub issue.

## Decision

| Piece | Choice |
|---|---|
| Where | A public issue on `matthaeusheer/leetlog`, labels `customer-feedback` plus `bug` / `enhancement` by kind. |
| Author | The GitHub App **LeetLog Feedback**: issues show as `leetlog-feedback[bot]`. Installed on `leetlog` only, Issues and Contents write. The server signs a JWT with the App's key (`FEEDBACK_GITHUB_APP_ID`, `FEEDBACK_GITHUB_APP_PRIVATE_KEY`) and uses one-hour installation tokens. Unset → no button. |
| Assignee | `matthaeusheer` (`FEEDBACK_GITHUB_ASSIGNEE`), so every issue sends the owner an email. |
| Identity | None in the issue: no name, email or user id. The form says it is public. |
| Screenshot | One, shrunk in the browser, committed to the `feedback-assets` branch (never merged) via the contents API; commit-pinned raw URL in the issue. |
| Limit | 5 per user per rolling 24 h, in the database (`feedback` table, service role only). |
| Demo | Never. |

## Setup (owner, once)

| Step | Where |
|---|---|
| New GitHub App "LeetLog Feedback"; homepage `https://leetlog.dev`; webhook off | `matthaeusheer`, Settings, Developer settings, GitHub Apps |
| Repository permissions: Issues and Contents read & write (Metadata read is automatic) | same page |
| Install it on `matthaeusheer/leetlog` only | the App's Install App |
| Generate a private key; set `FEEDBACK_GITHUB_APP_ID` and `FEEDBACK_GITHUB_APP_PRIVATE_KEY` | Vercel Production and Preview, then deploy |

## Considered options

- **Private feedback repo**: keeps text and screenshots private; rejected by the owner for now.
- **`matthaeusheer-bot` with a classic token**: no setup, but issues by a personal account and a token that writes to every public repo the bot can.
- **Screenshots in Postgres, served by a public route**: no image on Test (Vercel login); a public unauthenticated route to maintain.
- **Feedback in our database only**: no triage in GitHub; another inbox.

## Consequences

- A leaked App key reaches only `leetlog`, Issues and Contents: rotate it like other secrets (`docs/security/secrets.md`).
- Deleting an account keeps its issues; they carry no identity.
- Images on `feedback-assets` stay reachable after an issue is closed; delete them by hand if one must go.
