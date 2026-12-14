# The Extension sends the submitted code with the Attempt

Status: accepted. Supersedes decision 19 of `docs/specs/browser-extension-grill.md` ("nothing of the user's code").

## Context

- Reflections say how a sitting felt, not where the code went wrong. An Agent that reads the Wrong Answers, their failing tests and the final code can point at the actual mistake.
- The Extension already reads LeetCode's and NeetCode's submit calls; the code is in their request bodies, the verdict in their answers.

## Decision

| Piece | Choice |
|---|---|
| What | Every judged submit (Accepted or not, never Run code) as a Submission: code, language, verdict, tests, runtime, memory, percentiles, failing test, error. |
| When | Only with a Save: buffered per problem in session storage, sent with the Attempt; later submits that day are appended to it. |
| Where | Only to LeetLog, the user's own rows (RLS). Nothing in the Log panel. |
| Bounds | Code ≤ 64 KB (else kept without code), outputs ≤ 8 KB, ≤ 50 per Attempt. |

## Considered options

- **Opt-in toggle**: safer for strangers, friction for the one user who asked. Revisit before a store listing.
- **Accepted only**: loses the failed submits, which are where the issues are.
- **Import from LeetCode's submission history**: works without the Extension, but another API, paging and rate limits; possible later.

## Consequences

- `docs/extension.md` "What leaves the browser" lists code and results.
- A store listing needs a privacy text that names code.
