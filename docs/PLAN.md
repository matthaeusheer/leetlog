# LeetLog: build plan

> **For a fresh session:**
> - Read this file and `docs/handover.md` (the full spec, including Appendices A/B with the seed content).
> - Then build steps 1→10 autonomously: one conventional commit per step, and test each view in Chrome with the dev login.
> - Don't push or deploy without asking.
> - Never print secret values from the `.env` files.
> - Sections 0–3 of the setup checklist below are **done** (see §5d).

## Context
You're working through NeetCode 150 in Python. Your problems live in a Google Sheet, your templates in a Google Doc, and your insights have no home. LeetLog brings all three into one small web app where they link to each other, are searchable, and show your progress. The spec is `docs/handover.md`. This plan follows it, with these changes from this session:

- **Views** (vertical nav on the right): **Dashboard** (default), **Tracker**, **Templates**, **Patterns** (renamed from "insights"), and **Graph** (5th item).
- **Google login** through Supabase, instead of a magic link.
- **The tracker groups attempts under their problem.** The problem's cells (Name, Topic, Difficulty, Solved before?) appear once, on the problem's first row. The attempt cells (Date, Time, Redo, Review, Solved?, Reflection) appear on every row, so further attempts stack underneath.
- **A strict design system**, documented in the repo and used everywhere.
- **Open-source-ready repo**: devbox, Conventional Commits, CI, and a minimal README.
- Review (from handover §4.5) moves into the Dashboard's "Due" panel. There is no separate view for it.

`/Users/matt/repos/leetlog/` is empty, so the project starts from scratch. Docker 29, gh (logged in) and devbox 0.19 are installed.

---

## 0. What YOU set up first (before I start)
1. **Supabase project**: create one at supabase.com (pick the EU/Frankfurt region). Keep these: Project URL, publishable (anon) key, service-role key (used only by the import script), and the DB connection string (for the nightly export).
2. **Google OAuth client** in Google Cloud Console:
   - OAuth consent screen: External, Testing mode, with your own Gmail added as a test user.
   - Credentials: create an OAuth client ID of type *Web application*.
   - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback` and `http://127.0.0.1:55321/auth/v1/callback` (the second is for local dev; see §5c).
3. **Supabase dashboard**:
   - Auth → Providers → Google: paste the client ID and secret.
   - Auth → URL Configuration: Site URL `http://localhost:3000`; redirect allowlist `http://localhost:3000/auth/callback`, plus your Vercel URL later.
4. **Docker running** locally, for `supabase start`.
5. **Your sheet as CSV**: File → Download → CSV. Put it somewhere outside the repo.
6. **Later, for deploy**: import the repo into Vercel and set its env vars; add the GitHub secret `SUPABASE_DB_URL` for the nightly export.
7. **After your first login**: turn off Auth → "Allow new users to sign up". Your existing account keeps working, and nobody else can create one.

I'll provide `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ALLOWED_EMAILS`) and `supabase/.env.example` (Google client ID and secret for local auth).

---

## 1. Stack
- **Next.js (App Router, latest stable) + React + TypeScript (strict)**, with **pnpm**.
- **Tailwind v4** using design-system tokens defined with `@theme`. **shadcn/ui** provides the primitives (Popover, Command, Dialog, Tooltip, DropdownMenu), restyled to the tokens.
- **TanStack Table v8** for the tracker.
- **Supabase**: Postgres, Auth (Google), full-text search. Uses `@supabase/ssr`, with generated DB types (`supabase gen types`).
- **Markdown** renders with `react-markdown` + `remark-gfm`, and code is highlighted with **Shiki** (dual light/dark theme).
- **Dashboard charts** are hand-rolled SVG (heatmap, ring, bars). No chart library, so the design stays fully controlled.
- **Graph**: `d3-force` drawing to canvas, with my own rendering on the design tokens.
- **Tooling**: Biome (lint + format, one tool), Vitest (pure logic only), husky + commitlint (conventional commits), GitHub Actions.

---

## 2. Design system (`docs/design.md` + `src/styles/tokens.css`)
References: **Vercel Geist** (type, gray scale, hairline borders), **Linear** (density, keyboard-first, quiet chrome), **Radix Colors** (12-step scale semantics), **GitHub** (contribution graph).

- **Type**: Geist Sans and Geist Mono (`geist` package). The scale is 12 / 13 / 14 / 16 / 20 / 24 / 32. UI text is 14, table text is 13, labels are 12 with medium weight. Numbers use `tabular-nums`. Headings get tight tracking. All labels are sentence case.
- **Color**: one 12-step **gray** scale, with steps used as follows:
  - 1: app background
  - 2: subtle surface
  - 3–5: element backgrounds and their hover/active states
  - 6–8: borders
  - 11–12: text

  There is one **accent** (blue), used only for focus, selection and links. **Status hues** are green, amber, orange, red and purple. Every color has a light and a dark value.
- **Chips**: a fixed palette of about 12 named hues (`red`, `orange`, `amber`, `lime`, `green`, `teal`, `cyan`, `blue`, `indigo`, `violet`, `pink`, `gray`), each with a bg/fg pair for light and dark. Topics store a **hue key**, not a raw hex. The handover's colors map to the closest hue, so your sheet's look carries over and still works in dark mode. Enum colors follow the handover §3.
- **Spacing**: a 4px grid. Only the steps 1, 2, 3, 4, 6, 8, 12 and 16 are allowed.
- **Radius**: 4 (chips), 6 (inputs/buttons), 8 (cards/popovers).
- **Elevation**: 1px hairline borders. One shadow token, used only for popovers and dialogs.
- **Motion**: 120–150ms ease-out, on opacity and transform only.
- **Icons**: lucide at 16px, stroke 1.5.
- **Layout**:
  - A content column, with a **right-side vertical nav** about 220px wide. The nav holds: the wordmark, five items with icons and `g d / g t / g e / g p / g g` shortcuts, a ⌘K search trigger, and at the bottom a theme toggle and the user menu.
  - The nav collapses to icons below 1024px.
  - The tracker and graph run full-bleed.
- **Banned**: gradients, glassmorphism, emoji in the UI, colored section backgrounds, card shadows, centered hero layouts, and arbitrary Tailwind values (`[13px]`). Biome/grep in CI flags arbitrary values outside `tokens.css`.
- **Primitives** in `src/components/ui/`: Button (primary/secondary/ghost, sm/md), Input, Textarea, Chip, ChipSelect (searchable popover with colored chips and a check mark), DatePicker cell, Kbd, Card, Stat, EmptyState, Markdown, CodeBlock (with a copy button), LinkPicker. Each view is built only from these.

---

## 3. Data model (`supabase/migrations/`)
The schema follows handover §3, with these changes:
- **`user_id uuid not null default auth.uid()`** on every table, plus RLS `user_id = auth.uid()` for all operations. Multiple users are then safe by construction, which is good for open-source. `ALLOWED_EMAILS` is also checked in middleware.
- **`topics.hue`** is a text key replacing `color_bg`/`color_fg`. A trigger on `auth.users` insert seeds your 19 topics in order.
- **`problems`**: `name`, `leetcode_number`, `url`, `topic_id`, `difficulty`, **`solved_before`**. That field moved here from attempts because it's a property of the problem (your grouped-row layout).
- **`attempts`**: as in the handover, minus `solved_before`.
- **`templates`** + **`code_examples`**: as in the handover.
- **`patterns`**: the handover's `insights` table, renamed. Fields are `title`, `rule`, `why`, `example`, `trap`, `next_review` and `review_interval_days`.
- **A single generic `links` table** replaces the four join tables:
  - Columns: `(id, user_id, a_kind, a_id, b_kind, b_id, created_at)`, with `kind ∈ {problem, template, pattern, topic}`.
  - The pair is stored in normalized order behind a unique constraint. Links are undirected.
  - After-delete triggers on each entity table remove that entity's links.
  - This allows any-to-any links (pattern↔pattern, template↔template). `created_at` drives the graph's time replay.
  - The problem/template `topic_id` columns count as implicit edges in the graph.
- **Search**: generated `tsvector` columns (`simple` config, because your notes mix English and German) and GIN indexes, per handover §3. A single RPC, `search(q)`, returns `(kind, id, title, snippet)`.
- **Views/RPCs**:
  - `dashboard_stats()`: daily attempt counts, solved-by-difficulty, per-topic coverage.
  - `due_items()`: handover §4.5 logic.
- **Seeds**: Appendix A templates and Appendix B patterns, including their links. They're loaded by `pnpm seed:knowledge`, which uses the same Markdown parsers as the in-app import.
- **NeetCode 150 catalog**: an **opt-in** script, `pnpm seed:neetcode`. The tracker shows only problems with at least one attempt; unattempted catalog entries show up in typeahead and in dashboard coverage. If you skip it, the wheel shows totals from your own logged problems instead.

---

## 4. Views
**Dashboard (`/`)**: based on what LeetCode, NeetCode and the open-source trackers show:
1. **Header stats row**: current streak, longest streak, active days this year, and total attempts. Each is a Stat primitive with tabular numbers.
2. **Contribution heatmap**: GitHub-style, one row per year with a year switcher. Cell intensity = attempts that day, on a 5-step scale. Hovering shows the date, the count, and the problem names.
3. **Difficulty wheel**: a LeetCode-style segmented ring of solved unique problems (Easy/Medium/Hard). The center shows the total; hovering a segment shows that difficulty's count. A problem counts as solved if any attempt is "Yes"; "with help" solves appear as a lighter tint of the same segment.
4. **Topic coverage**: one bar per topic, in NeetCode order. Each bar shows clean solves vs. assisted solves vs. remaining.
5. **Due**:
   - Problems with a redo/review date due today and no newer attempt. "Log attempt" adds a row in the tracker.
   - Patterns due for recall. "Review" opens a recall dialog: it shows the title and hides the rule, then **Got it** advances the interval through `[1,3,7,21,60]` and **Again** resets it to 1.
6. **Recent**: the last 10 attempts, and below them the Solve time trend (median per difficulty, see GLOSSARY.md).

**Tracker (`/tracker`)**:
- Grouped rows, as you described. A problem's cells render once (rowSpan-style) and its attempts stack beneath.
- Every cell edits inline. Topic, difficulty and enum cells use ChipSelect; date cells use a compact date picker.
- The Name cell links to LeetCode, and an icon opens the problem detail sheet. The sheet shows attempt history, links and backlinks.
- **Add row**: type a name with typeahead. Choosing an existing problem adds an attempt to it; a new name creates the problem too. A "+" on each problem group adds another attempt.
- Sort, filter (topic, difficulty, solved status, date range), sticky header, and arrow-key cell navigation.
- Edits update the table immediately (optimistic updates through server actions) and roll back on error.

**Templates (`/templates`, `/templates/[slug]`)**:
- The list has a topic filter.
- The detail page uses the handover's fixed sections. Code examples are highlighted with Shiki and have a copy button.
- Editing is Markdown with a live preview. The code textarea uses 4-space tabs.
- A "Paste Markdown" import uses the Appendix A format.
- A Links panel shows links and backlinks.

**Patterns (`/patterns`, `/patterns/[id]`)**:
- A grid of cards with a topic filter. Each card shows the title and rule, and expands to Why / Example / Trap / Links.
- Import uses the Appendix B format.

**Graph (`/graph`)**:
- Force-directed. Node shape and color mark the kind: topic = large and hued; template, pattern and problem are smaller and neutral, with a kind glyph.
- Hovering highlights a node's neighbors; clicking opens the entity. A filter toggles kinds on and off.
- A **time slider** replays how the graph grew, based on `created_at` of entities and links.
- Each entity page also gets a backlinks panel.

**⌘K**: a command palette for search across all kinds, results grouped and with snippets, plus navigation commands.

**Auth**: `/login` has a single "Continue with Google" button. `/auth/callback` exchanges the code. Middleware protects everything else and checks `ALLOWED_EMAILS`.

---

## 5. Repo layout & practices
```
leetlog/
  devbox.json            # nodejs (LTS), pnpm, supabase-cli; scripts: dev, db, types, check
  .github/workflows/     # ci.yml (biome, tsc, vitest, build) · export.yml (nightly CSV → exports/)
  supabase/              # config.toml, migrations/, seed scripts
  scripts/               # import-sheet.ts, seed-knowledge.ts, seed-neetcode.ts
  docs/design.md         # the design system, the source of truth
  src/app/               # routes: (app)/{page,tracker,templates,patterns,graph}, login, auth/callback
  src/components/ui/     # primitives only
  src/features/<view>/   # view components + server actions + queries
  src/lib/               # supabase clients, markdown parsers, stats (streak, heatmap), csv
  src/styles/tokens.css
```
- **Conventional commits**, one commit per milestone step on `main`.
- **README** sections: one-line pitch, screenshot, features (5 bullets), quick start (`devbox shell` → `devbox run setup` → `devbox run dev`), deploy (Supabase + Google + Vercel in ~6 steps), and an MIT license.
- `CONTRIBUTING`/`CODE_OF_CONDUCT` are not included.
- **Tests** (Vitest) cover the logic that is easy to get wrong:
  - streak and heatmap bucketing
  - the CSV parser (`DD.MM.YYYY` and `D.MM.YYYY` dates; duplicate names collapse into one problem with several attempts)
  - the template and pattern Markdown parsers
  - the interval ladder
- **Nightly export**: the handover §7 GitHub Action, with attempts joined to their problem and topic.

---

## 5b. Concept docs (`docs/concepts/`)
These are short learning notes. Each one has a one-paragraph summary, then Mermaid diagrams (GitHub renders them), "how it works here" with concrete file and variable names, common pitfalls, and a **References** list of primary sources (RFCs, Supabase/Next.js/Postgres docs). No filler.
- `iam.md`: authentication vs. authorization.
  - The OAuth 2.0 / OIDC authorization-code flow with PKCE, as a sequence diagram: browser → Next.js → Supabase Auth → Google → callback → session cookie.
  - What each ID and secret is, where it lives and why. Covers the Google client ID and secret, the redirect URIs, the publishable vs. secret key, JWTs and refresh tokens, `ALLOWED_EMAILS`, and RLS with `auth.uid()`.
  - Supabase's "OAuth Server" feature vs. "Sign in with Google".
  - Refs: RFC 6749, RFC 7636, OIDC Core, Supabase Auth docs.
- `environments-and-secrets.md`: local stack vs. hosted, `.env*` precedence in Next.js, and a matrix of which secret goes where (laptop / Vercel / GitHub Actions / Supabase dashboard).
- `rls.md`: Postgres row-level security as the real security boundary. Covers policies, `auth.uid()`, why the publishable key is safe in the browser, and why the secret key must never leave the server.
- `knowledge-graph.md`: the generic `links` table design vs. typed join tables, the trade-offs, and how the graph's time replay works.
- `spaced-repetition.md`: the fixed interval ladder vs. SM-2/FSRS, and why fixed was chosen.

## 5c. Local dev & autonomous testing (from preflight)
- Ports 54321–54324 are taken by the **jobby** project's local Supabase. LeetLog's local stack uses **55321–55329** (`supabase/config.toml`).
- **Supabase "OAuth Server" is on** (authorization path `/oauth/consent`). The dashboard required it to be on before you could activate Google, so it stays on. Don't implement `/oauth/consent`; no third-party OAuth clients are registered. `iam.md` explains what the OAuth Server is (Supabase acting as a provider for other apps) vs. Sign in with Google (Supabase as a client of Google).
- **Testing without your Google password**:
  - Only in the local stack, email/password auth is enabled, with seven seeded test personas (`fiona@`, `frank@`, `peter@`, `lulu@`, `larry@`, `emil@`, `newton@leetlog.test`; credentials in `supabase/seed.sql`).
  - The Problem limit (Free: 20) is a `BEFORE INSERT` trigger on `problems` that raises `problem_limit_reached` (SQLSTATE `P0001`, same text in the hint). `service_role` and `postgres` are exempt on purpose: that is how the seed gives Larry 31 Problems while Free and how `pnpm import:sheet` (secret key) imports any volume. Browser clients are never exempt.
  - `/login` shows a "Dev sign-in" form with one-click persona buttons only when `NEXT_PUBLIC_DEV_LOGIN=true`, which is set only in `.env.development.local`.
  - I test every view in Chrome this way. Real Google sign-in gets one manual check by you, at the end.
- **Preflight passed**:
  - Docker is running.
  - Both env files exist with all keys set.
  - The hosted Supabase project is reachable.
  - devbox can provide `supabase-cli` 2.111 and pnpm.
  - The Chrome extension is connected.
  - Ports 3000 and 55321+ are free.

## 5d. Verified state (2026-11-20, before /clear)
- **Repo**: `/Users/matt/repos/leetlog`, remote `git@github.com:matthaeusheer/leetlog.git`, branch `main`, with one commit (`feat: init commit`). The existing `.gitignore` already ignores `*.env.local` and `*.env`. Keep it and extend it.
- **Spec**: `docs/handover.md`, copied into the repo as `docs/handover.md`.
- **Hosted Supabase** (`cbmegegwfjhbwzunlyto`):
  - The Google and email providers are enabled; `disable_signup` is false.
  - `/auth/v1/authorize?provider=google` returns 302 to Google with the right callback, and Google shows the account chooser, so the hosted Google flow works.
  - The secret key is valid (the admin API answers; 0 users).
  - The schema is still empty.
- **Google client**: the hosted redirect URI is registered. `http://127.0.0.1:55321/auth/v1/callback` is now registered too: Google shows the "Continue to LeetLog" account chooser for it.
- **Env**:
  - `.env.local` has `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `ALLOWED_EMAILS`.
  - `supabase/.env` has `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`.
  - Never print their values.
- **Sheet CSV** (`/Users/matt/repos/leetlog_tracker.csv`, 22 rows):
  - Row 1 is blank and row 2 is the header. Header cells contain newlines (`"Time taken\n[min]"`).
  - Columns 0–9 are the tracker: Name, Date, Topic, Difficulty, Time, Redo, Review, Solved Before?, Solved?, Reflection.
  - Columns 12–16 are a **separate side table** (Name, Date, Topic, Time, Notes). It's a study-session log with topics like "System Design". **The import skips it.** Tell me if you want it imported, for example as attempts without a problem or as a "sessions" table.
  - Dates are `DD.MM.YYYY`.
- **Tools**: Docker 29 is running; Node 26 and gh are installed (logged in). `supabase-cli` and pnpm come from devbox. The Chrome extension is connected.
- **Ports**: jobby's local Supabase holds 54321–54327, so LeetLog's local stack uses 55321+.
- **Hosted DB migrations**: apply them with `supabase link --project-ref cbmegegwfjhbwzunlyto` + `supabase db push`. That needs the DB password: ask the user to run `! supabase link` themselves, or skip and develop on the local stack only until deploy.

## 6. Build order (each step is a commit)
1. `chore: scaffold` (Next, pnpm, devbox, Biome, husky/commitlint, CI, `.env.example`, LICENSE)
2. `feat(ui): design tokens, primitives, app shell with right nav` (+ `docs/design.md`)
3. `feat(db): schema, RLS, links, search, triggers` (+ generated types)
4. `feat(auth): google sign-in and allowlist`
5. `feat(tracker): grouped problem/attempt table with inline editing`
6. `feat(templates)` → `feat(patterns)` (including Markdown import and `seed:knowledge`)
7. `feat(links): link picker, backlinks, ⌘K search`
8. `feat(dashboard): heatmap, difficulty ring, streaks, topic coverage, due + recall`
9. `feat(graph): force graph with time replay`
10. `feat(scripts): sheet CSV import, neetcode seed` · `ci: nightly export` · `docs: README` · `docs(concepts): iam, environments, rls, graph, srs`

I won't create a GitHub remote or push without asking you first.

---

## 7. Verification
- `devbox run check` runs Biome, `tsc --noEmit` and Vitest, all green. `pnpm build` succeeds.
- `supabase db reset` applies the migrations cleanly. An RLS smoke test confirms a second user sees no rows.
- With the local stack running, Google sign-in works end to end, and a non-allowlisted email is rejected.
- Running `pnpm import:sheet` on your CSV turns *Contains Duplicate* into 1 problem with 2 attempts, shown as grouped rows.
- ⌘K finds "nonlocal" in patterns and "popleft" in code examples.
- In Chrome (claude-in-chrome) I'll check every view in light and dark mode at 1440px and 390px wide, and confirm inline edits persist after a reload. I'll take screenshots for the README.
