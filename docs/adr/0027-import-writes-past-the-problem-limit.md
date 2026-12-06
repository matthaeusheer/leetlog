# An Import writes past the Problem limit, through one service-role function

Status: accepted.

## Context

- Import from LeetCode / NeetCode (#476): the Extension reads a user's history, the Import page shows it, Import writes the chosen part.
- Owner decision: a Free user sees the whole history, so an Import ignores the Problem limit (20). Logging a new Problem afterwards stays limited.
- The limit is a database trigger (`enforce_problem_limit()`); the service role is exempt.
- The history is read in the user's browser: the server cannot prove it is genuine.

## Decision

| Piece | Choice |
|---|---|
| Writes | `import_history(p_user, problems, attempts, submissions, sites)`: one transaction, execute granted to the service role only |
| Caller | The `runImport` server action, with the secret key, for the user it verified (`requireWritableUser`; never the Demo) |
| What it writes | The import plan (`src/lib/import/plan.ts`), recomputed on the server from fresh data, never the page's |
| Guards in SQL | Every row gets `p_user`; an Attempt only into `p_user`'s Problems, a Submission only into `p_user`'s Attempts, a Topic only `p_user`'s; Submissions already stored are skipped |
| Re-runs | Idempotent by `(user, site, external_id)` and Problem + day, so the page may send batches and retry |

## Considered options

- **Security-definer function for `authenticated`**: callable straight from the browser, past the server's parsing and caps.
- **A session flag the trigger honours**: more moving parts for the same effect as the service role's exemption.
- **Import within the limit**: the owner chose to show the whole history.

## Consequences

- A Free user can get past the limit by sending a made-up history to `runImport`. Accepted: it costs effort, and the limit is meant to nudge, not to fence. ⟲ Revisit if imports are abused (e.g. many Problems without Submissions).
- `profiles.last_imports` records per site when an Import ran (Settings shows it).
