# Data export (P-02)

## Why
Launch requirement (data portability, `docs/LAUNCH.md`): a user can download everything they put into LeetLog.

## Behaviour
- `/account` gets a "Your data" card with two links: "Download everything (JSON)" and "Download Attempts (CSV)".
- `GET /account/export` -> JSON file; `GET /account/export?format=csv` -> Attempts CSV (Name, Date, Topic, Difficulty, Time, Redo, Review, Solved?, Reflection, LeetCode number), the sheet shape (`import:sheet` also reads older sheets with a Solved before? column).
- JSON shape: `{ schemaVersion: 1, exportedAt, email, topics, problems, attempts, templates, codeExamples, patterns, links }`, explicit columns, no `user_id`, no search vectors.
- Signed out: 401. Query error: 500 with a generic message, nothing partial. Headers: `Cache-Control: private, no-store`, `Content-Disposition: attachment`.
- Reads through the user's RLS client only. All pages are fetched in 1000-row pages.

## Out of scope
Demo-user guard (needs `profiles.is_demo` from #32), zip/streaming, billing data, rate limiting, import of the JSON.

## Tests
`src/features/account/export.test.ts` with a fake page fetcher: paging past 1000 rows, ordering, JSON shape, error aborts, CSV escaping and formula guard, filenames.
