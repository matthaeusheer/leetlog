# Assessments are made by Claude on the VM, which polls the database

Status: accepted.

## Context

- Assessment users want a judgment of their log and the next problems to do; that needs a language model.
- The owner wants no API billing yet: the VM's Claude Code runs on the owner's subscription.
- The VM has no inbound (Tailscale only, ADR 0013): the app cannot call it.
- Only the owner and one friend may use it; who they are is configuration, not code.

## Decision

| Piece | Choice |
|---|---|
| Trigger | Update inserts a request row; a systemd timer on the VM runs the worker every minute. |
| Database access | Login in role `assessment_worker`: execute on functions in schema `assessment` only (`sync_users`, `claim`, `snapshot`, `complete`, `fail`); schema not exposed to the API. |
| Allowlist | `ASSESSMENT_EMAILS` in the VM's secrets file; the worker syncs it to `assessment_users` every tick; RLS reads it. |
| Model run | `claude -p --tools "" --strict-mcp-config`, system prompt and JSON schema from the repo, snapshot on stdin, empty temp dir, 10 min timeout. |
| Output | `structured_output` validated by the worker against the shared schema; unknown LeetCode numbers dropped; stored as `jsonb` with schema version. |
| Limits | One open request per user, 5 per rolling 24 h, in the database. Runs stuck > 15 min are failed. |

## Considered options

- **Anthropic API from a Vercel function**: simplest, but billed per token; revisit when the feature leaves the allowlist.
- **Agent with the MCP server or a database login**: could read the log itself, but a prompt injection in a Reflection could then act; with no tools it can only write one bad Assessment.
- **Allowlist in a Vercel variable**: two places to keep in sync, and the database could not enforce it.
- **Supabase Realtime or a webhook to the VM**: needs a long-lived connection or inbound; a one-minute poll is enough.

## Consequences

- Assessment users' logs, Reflections included, are sent to Anthropic under the owner's account.
- An Update takes up to a minute to start plus the model's time; with the VM down it never answers, and the UI says so.
- Each environment that should make Assessments needs, once: the migration, an `assessment_worker` login, and the worker installed on the VM with that environment's connection (`ops/assessment/README.md`).
