# Skills page and Assessment: grill

> Later changed: Investment and Speed moved to the Dashboard ("Investment & Solve Time", ranges incl. All time, Speed also over the last 10 solves); Skills became the Goal page (Interview goal + Assessment, Assessment users only).

Asked for (user feedback): see where I am good and where I have gaps. (a) Which Topics I invested in recently: one line per Topic over time, normalized. (b) How fast I am per Topic and difficulty. Very clean. Then recommendations for the next Problems, which needs AI: an allowlisted board, analysed by an agent spawned on the owner's VM (no API pricing), polling for an Update request because the VM has no inbound, writing a structured Assessment and "what changed" back to Supabase.

Panel: **PM** (value, scope), **UX** (flows, states, a11y, `docs/ui-rules.md`), **Architect** (seams, data, security, ADRs). Run autonomously; the owner answered three things.

## Facts looked up

| Fact | Source |
| --- | --- |
| Owner: build the Assessment end to end; demo locally; going live on Production is an operator step. | Owner |
| Owner: the charts are for everyone on a new page; the Assessment part only for allowlisted users. | Owner |
| Owner: the allowlist is configuration (the VM's secrets file), never code. | Owner |
| "Insights" already names the owner's Grafana dashboards. | `GLOSSARY.md`, ADR 0013 |
| A Problem has one Topic (`problems.topic_id`) and a difficulty; an Attempt has date, minutes, outcome, Reflection. | `supabase/migrations/20261120000000_schema.sql` |
| Solve time and its median already exist as pure TypeScript. | `src/lib/solve-time.ts` |
| NeetCode 150 (number, name, Topic, difficulty) is in the repo; so is the full LeetCode catalog. | `src/lib/knowledge/neetcode150.ts`, `src/data/leetcode-problems.json` |
| `claude -p` on the VM runs on the owner's subscription with `--tools ""`, `--system-prompt` and `--json-schema`; the result's `structured_output` is the validated object. Needs `--strict-mcp-config`: without it the run hangs waiting on the user's MCP servers. | `claude --help`, tried on the VM |
| The VM already pulls from our databases with narrow Postgres logins (`insights_reader`), set up by an operator script; secrets in root-only env files. | ADR 0013, `ops/insights/` |
| `pg` is a dev dependency; Python on the VM has no Postgres driver. | `package.json` |

## Round 1: scope and naming

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | Page name? | The owner said "Insights". | One vocabulary: two meanings of Insights confuse. "Skills" says what it shows: where you are strong and where the gaps are. | Insights is taken (ADR 0013). | **Skills**, nav item after Graph, `g s`. ⟲ revisit if the owner wants "Insights" (then rename the owner's term). |
| 2 | What does Skills show? | Investment, speed, then the Assessment. Nothing else. | Three cards, stacked: Investment, Speed, Assessment (allowlisted only). | — | As PM. |
| 3 | Who sees it? | Everyone, Demo included (it sells). | Assessment card absent, not disabled, for everyone else. | Allowlist checked in the database, not only in the UI. | As all. |
| 4 | Out | Recommendations without AI, sharing, notifications, per-Topic pages, editing an Assessment, Production rollout in this run. | — | API billing, any tool use by the model. | Out of scope. |

## Round 2: Investment chart

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 5 | What is invested? | Effort. | — | Minutes are often blank; Attempts always exist. | **Attempts** per Topic. |
| 6 | Normalized how? | "Where did my time go" each week. | — | Share of that week's Attempts (0–1); weeks without Attempts are empty. | Weekly share. |
| 7 | Shape? | "One line per Topic, expanding." | Ridgeline: one lane per Topic, a smooth filled area whose height is the share, in the Topic's colour. Topic name left of its lane. Axis: months only. No legend. | — | As UX. |
| 8 | Which lanes? | Gaps matter: show untouched Topics too. | All Topics in their fixed order; a flat lane reads as "not touched". "No topic" last, only when it has Attempts. | — | As UX. |
| 9 | Range? | "Recent times". | One select at the page header: 3 months, 6 months (default), 12 months. Drives every card. Remembered per browser. | Weekly buckets ending today. | As UX. |
| 10 | Hover? | — | Tooltip on data: Topic, week, "N of M Attempts". Keyboard: lanes are focusable rows. | — | As UX. |
| 11 | Nothing in range? | — | ~~"No Attempts in this range." in the card, one line.~~ Later (#481): the chart anyway, every lane flat; touched lanes run dashed at zero to the range edges; All time from the first Attempt, at least 5 weeks. | — | As UX. |

## Round 3: Speed

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 12 | What is fast? | Median Solve time per Topic and difficulty. | — | Reuse Solve time and `percentile` from `src/lib/solve-time.ts`. | As Architect. |
| 13 | Shape? | — | A compact table: Topics × Easy / Medium / Hard, cell = median minutes. Cell tinted by how it compares to the user's own median for that difficulty across Topics (slower = warmer); untinted with fewer than 2 solves. Tooltip: median, solves, range. | — | As UX. |
| 14 | No solves? | Gaps must show. | "–" muted. | — | As UX. |
| 15 | Range? | — | Same select as Investment. | — | As UX. |

## Round 4: Assessment

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 16 | What is it? | Where I stand, where to invest, what to do next, what changed. | One card: Summary (2–3 sentences), Focus (up to 3 Topics with a why), Next Problems (3–6, LeetCode link and a why), Topics (standing per Topic: Strong, Solid, Weak, Untouched, with a note), Since last time (bullets; absent on the first). | Structured JSON, versioned (`v: 1`), validated by a schema in the app and by the worker. | As all. |
| 17 | Recommended Problems real? | Must exist. | — | The model picks from candidates the worker gives (NeetCode 150 not yet logged; any LeetCode number is checked against the catalog); unknown numbers are dropped. | As Architect. |
| 18 | Update flow? | One button. | **Update** in the card header. Pending: button busy, "Updating…" and the request time; the page refreshes itself every 10 s. Done: new Assessment fades in. Failed: one red line and Update again. Nothing in 15 min: "The analyser did not answer." | One open request per user; at most 5 per rolling 24 h; enforced in the database. | As all. |
| 19 | First visit? | — | Empty card with only **Update**. | — | As UX. |
| 20 | Who is allowed? | Owner and one friend. | — | Emails in the VM's secrets file (`ASSESSMENT_EMAILS`). The worker syncs them into an `assessment_users` table every tick; RLS lets only those users read and request. One source of truth, no Vercel variable. | As Architect (ADR 0023). |
| 21 | VM down? | — | The request ages to "did not answer". | Allowlist stays as last synced; nothing else breaks. | As Architect. |

## Round 5: worker

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 22 | How does the VM learn of a request? | — | — | A systemd timer every minute runs the worker once: sync allowlist, claim the oldest request, build the snapshot, run the model, write back. No inbound needed. | As Architect. |
| 23 | DB access? | — | — | A login in role `assessment_worker` that may only execute functions in schema `assessment` (not exposed to the API): `sync_users`, `claim`, `snapshot`, `complete`, `fail`. Same operator flow as `insights_reader`. | As Architect. |
| 24 | Which model run? | No API pricing. | — | `claude -p` as the VM user with the subscription login, `--tools "" --strict-mcp-config` (no files, no shell, no web), system prompt and JSON schema from the repo, in an empty temp dir. The snapshot goes in on stdin. Reflections are untrusted text; with no tools, prompt injection can at most skew one Assessment. | As Architect (ADR 0023). |
| 25 | What is in the snapshot? | — | — | Topics, Problems (name, number, Topic, difficulty), Attempts (date, minutes, outcome, Reflection up to 500 chars), today, the previous Assessment and its date, the candidate list. No email, no ids beyond row-local keys. | As Architect. |
| 26 | Stuck runs? | — | — | `claim` fails a run older than 15 min; the worker has a 10 min timeout on the model. | As Architect. |
| 27 | Worker language? | — | — | TypeScript with `pg`, bundled with esbuild into `/opt/leetlog-assessment`, run by the repo's Node. Shares the report schema with the app. | As Architect. |
| 28 | Demo? | — | Never: the Demo user is never allowlisted. | Requests refused for `is_demo()`. | As all. |
| 29 | Account deletion? | — | — | Rows cascade. | As Architect. |

## Round 6: build

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 30 | Seams? | — | — | Pure `src/lib/skills.ts` (investment, speed) with unit tests; report schema in `src/lib/assessment/report.ts` with tests; SQL functions and RLS in database tests; worker's pipeline with an injected model runner and DB; UI by Playwright. | As Architect. |
| 31 | Tickets? | Thin vertical slices. | — | 1: Skills page with Investment and Speed. 2: Assessment data (tables, functions, RLS, request action). 3: Assessment card (blocked by 2). 4: VM worker and install (blocked by 2). | As PM. |
