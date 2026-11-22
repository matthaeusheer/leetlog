# Data export: grill (P-02)

Skeptic (S) and product owner / architect (A). No human was available, so both roles are played here.

**Q1 S: Zip, one CSV per table, or one JSON?** A zip needs a dependency or hand-rolled archive code.
A: One JSON file. It keeps relations (ids), nested-free but complete, and needs no dependency. Plus one CSV for the thing people actually open in a spreadsheet: Attempts joined with Problem and topic (same shape as the nightly export and the import sheet, so it round-trips with `import:sheet`).

**Q2 S: Which client reads the data? The nightly export uses a DB URL with full access.**
A: The signed-in user's RLS client (`createClient`) only. No admin key. Filtering by `user_id` is redundant for security (RLS) but we do not add it: RLS is the boundary and the tests of `supabase/tests` already cover it.

**Q3 S: PostgREST returns at most 1000 rows per request. Attempts easily exceed that.**
A: The fetcher pages with `.range()` in 1000-row pages, ordered by a stable key (`created_at`, `id`), until a short page. This is the main code under test, behind a small port so it is unit-testable.

**Q4 S: Is a route handler or a server action right? Is `/account/export` protected by the proxy?**
A: `GET` route handler at `src/app/(app)/account/export/route.ts` (URL `/account/export`). The proxy sends signed-out requests to `/login?next=...`; the handler also checks `auth.getUser()` itself and answers 401 JSON, since a handler must not redirect an API-ish call blindly and must never rely on the proxy alone. A plain `<a href download>` works, no JS needed.

**Q5 S: GET with cookies is cacheable or CSRF-able.**
A: Responses send `Cache-Control: private, no-store`. A cross-site GET can trigger a download but cannot read it (no CORS); SameSite cookies from Supabase SSR further limit it. No state changes, so acceptable. Route handlers are not cached by default in this Next version when they read cookies; verified by reading the docs and by the explicit header.

**Q6 S: Memory and response size for a power user.**
A: A user's rows are small (a few thousand Attempts, tens of templates). Build in memory, return once. Streaming is not worth the complexity. Documented limit.

**Q7 S: What is in the file? Search vectors (`fts`), internal ids?**
A: Explicit column lists per table (never `select *`), so generated `fts` columns and any future internal columns stay out. Ids stay so the links table is meaningful. `user_id` is omitted. Profile/billing data is not exported (Stripe ids are not the user's content); the file has `exportedAt`, `schemaVersion: 1`, and the account email.

**Q8 S: Demo user must not export.**
A: The Demo user (`profiles.is_demo`) arrives with #32, which this branch does not contain. Out of scope here; documented in the PR. Demo data is shared seed data, so the exposure is nil, and the follow-up is a one-line guard.

**Q9 S: A failing query halfway must not produce a truncated file that looks complete.**
A: Any query error aborts: respond 500 with a generic JSON error, no partial body. Error is logged server-side.

**Q10 S: Filename, content type, encoding; CSV injection.**
A: `leetlog-export-YYYY-MM-DD.json` / `leetlog-attempts-YYYY-MM-DD.csv` via `Content-Disposition: attachment`, UTF-8. CSV: RFC 4180 quoting; fields starting with `= + - @` get a leading apostrophe-free guard? Decision: prefix a single quote only for cells that start with `=`, `+`, `@`, tab or CR (not `-`, since negative numbers and dates are not at risk and none of our numeric columns are text), because a reflection typed by the user opens in Excel. Reflection text is the only free text in the CSV besides names.
