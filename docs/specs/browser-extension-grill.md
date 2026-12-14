# Browser extension: grill

Asked for: a Chrome extension (Brave must work too), named **leetlog.dev**, that logs an Attempt when a problem is solved on LeetCode or NeetCode. On an accepted solution a panel opens on the right with the form filled in as far as possible, Reflection left empty. Manual logging from the extension too, like the Tracker. LeetLog's look. Prior art: LeetTrack, SyncLeet, LeetHub v2.

Panel: **PM** (value, scope), **UX** (flows, states, a11y, `docs/ui-rules.md`), **Architect** (seams, data, security, ADRs). Run autonomously: the panel decided; the owner was not asked.

## Facts looked up

| Fact | Source |
| --- | --- |
| The extension's background requests carry the `leetlog.dev` session cookie (`SameSite=Lax`) on GET and POST, in Chromium and Brave 1.100 (Chromium 158). POST carries `Origin: chrome-extension://<id>`. | Spike: test server + unpacked extension, both browsers headless |
| LeetCode: submit is `POST /problems/<slug>/submit/` → `{submission_id}`; the result is polled at `/submissions/detail/<id>/check/` until `state: SUCCESS`, `status_msg: "Accepted"`. Run code uses ids like `runcode_…` on the same check URL. | LeetCode web app |
| NeetCode: submit is `POST /api/executeCodeFunctionHttp` `{data: {problemId, rawCode, lang}}`; the answer carries `status.description: "Accepted"`. Run is `runCodeFunctionHttp`. Problem pages are `/problems/<nc-slug>/question` and `/solution`. | NeetCode's app bundle |
| NeetCode's bundle holds a table of 1104 problems: name, NeetCode topic (the same 19 names as LeetLog's Topics), difficulty, LeetCode slug, NeetCode slug, LeetCode number. 74 NeetCode slugs differ from LeetCode's (`two-integer-sum` → `two-sum`). | NeetCode's app bundle |
| LeetLog's own catalog (`src/data/leetcode-problems.json`) has 156 problems only. | Repo |
| `auth/signout` signs out with Supabase's default scope (global). | Repo |

## Round 1: scope

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | Name? | The owner's words: **leetlog.dev**. | Inside the panel the brand is LeetLog (one vocabulary). | — | Extension name `leetlog.dev`; the panel says LeetLog. ⟲ revisit for the store listing. |
| 2 | Sites? | leetcode.com and neetcode.io. leetcode.cn later. | — | Two adapters behind one interface. | leetcode.com, neetcode.io. |
| 3 | Browsers? | Chrome and Brave. | — | Manifest V3, Chromium APIs only (no `sidePanel`, see 9). Edge comes along. | Chrome, Brave. Firefox out. |
| 4 | Saved automatically? | No: a wrong Attempt counts everywhere (Heatmap, Streak, limit), ADR 0008's lesson. | Prefill, one click to Save. | Nothing written until Save. | Prefilled, saved only on Save. |
| 5 | What opens the panel? | An accepted submission. A failed one is not a solve; logging a give-up is manual. | Run code never opens it. | Detect the submit answer, not page text. | Accepted submission only. |
| 6 | Accepted twice? | One Attempt per sitting. | After a Save the same Problem does not open again that day; dismissed without Save, the next accept opens it again. | Kept in the extension's session storage. | As UX. |
| 7 | Distribution? | Store listing needs the owner's developer account and a privacy text. | — | Unpacked build first; the store is a follow-up. | Unpacked zip now; Chrome Web Store out of scope. |

## Round 2: architecture

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 8 | How does the extension sign in? | Zero setup: logged in to LeetLog = extension logged in. | Signed out: a "Log in" button opens LeetLog's login. | Reuse the site's session cookie (spike: works in both browsers). No tokens, no migration, RLS unchanged; LeetLog's Log out disconnects it too. See ADR 0018. | Session cookie. |
| 9 | Panel surface? | "A popup on the right." | Auto: a panel slides in at the page's right edge. Manual: the toolbar icon's popup. Same form in both. | `chrome.sidePanel.open()` needs a user gesture, so it cannot open on an accept. The in-page panel is an extension page in an iframe inside a shadow root: the site's CSS and scripts cannot reach the form. | In-page panel (auto) + toolbar popup (manual), one app. |
| 10 | Server API? | — | — | Two JSON route handlers under `/api/extension`: **context** (GET: who, Problem match, Topics, Plan room) and **attempt** (POST: logs an Attempt, with a new Problem when needed). They reuse the Tracker's saving (`save-rows`), idempotent by a client id. | As Architect. |
| 11 | CSRF and abuse? | — | — | POST only with `Origin: chrome-extension://…` and a JSON body; no CORS headers, so no page can read answers; `no-store`. Signed out → 401 JSON (the proxy lets `/api/extension` through; the handler checks). Demo viewer → read-only refusal. | As Architect. |
| 12 | Which Problem? | Never a duplicate. | The panel names the Problem it will log to. | Match the user's Problems by LeetCode number, then by name (case-insensitive). Else a new Problem: name, number, difficulty, LeetCode URL, Topic by name from the problem table. NeetCode-only problems: NeetCode URL, no number. | As Architect. |
| 13 | Where do problem facts come from? | Topic and Difficulty filled. | — | The NeetCode table (1104) shipped in the extension, generated by a script; LeetCode pages also ask LeetCode's GraphQL for title, number, difficulty, so problems outside the table work. | Extension-side table + LeetCode GraphQL. |
| 14 | Free Problem limit? | Never lose the reflection. | At the limit a new Problem shows the limit text and Upgrade; an existing Problem logs as usual. | Context says whether there is room; the database refuses anyway. | As UX. |
| 15 | Which LeetLog? | Production by default. | — | Built per environment: `LEETLOG_URL` at build time (default `https://leetlog.dev`) sets the origin and its host permission. | Build-time URL. |
| 16 | Where does the code live? | — | Same look: reuse LeetLog's primitives. | `extension/` in this repo: React + Tailwind with `tokens.css` and `src/components/ui`, bundled by esbuild; tests in Vitest. | As Architect. |
| 17 | Detecting accepted? | — | — | A main-world script wraps `fetch`/`XMLHttpRequest`, reads only the submit and check answers, and posts `{site, slug}` to the content script. Parsers are pure functions tested with recorded answers. A faked event only opens a prefilled panel; Save is still the user's. | As Architect. |
| 18 | Permissions? | Few warnings at install. | — | `storage`; hosts: leetcode.com, neetcode.io, the LeetLog origin. No `tabs`, no `cookies`, no `<all_urls>`. | As Architect. |
| 19 | What leaves the browser? | Nothing of the user's code. | — | To LeetLog: the problem facts and the form. To LeetCode: the GraphQL question query. | As PM. |

## Round 3: the form

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 20 | Fields? | As the phone Log sheet: Date, Minutes, Solved?, Redo, Reflection. | Problem header with number, Difficulty and Topic. For a new Problem, Topic and Difficulty are pickers (prefilled); for an existing one read-only (edited in the Tracker). | — | As UX. |
| 21 | Date? | Today. | Editable. | Local date (`todayIso`). | Today. |
| 22 | Minutes? | The time spent. | Editable, empty if unknown. | Active time: seconds the problem tab was visible since it was first opened in this browser session, counted per problem, rounded up to minutes, reset after Save. | Active time. |
| 23 | Solved? | Yes on accept. | — | "With solutions" if the problem's Solutions or Editorial page was opened before the accept. Hints are not detectable. | Yes, or With solutions. |
| 24 | Redo? | Empty, as in the Tracker. | — | — | Empty. |
| 25 | Reflection? | Empty, as asked. | Focused when the panel opens, placeholder "What did you learn?". Plain textarea (Markdown text, as stored). | — | Empty, focused. |
| 26 | Templates and Patterns links? | Valuable, but the Tracker has them. | — | Needs the matcher API; later. | Out. ⟲ revisit. |
| 27 | Manual logging off a problem page? | Yes: "open the popup and fill everything in". | Popup starts with a problem search (your Problems first, then the problem table, or a custom name), then the form. On a problem page it starts on that problem. | Popup asks the active tab's content script for its problem. | As UX. |

## Round 4: states

| # | State | Decision |
| --- | --- | --- |
| 28 | Loading | Form layout drawn at once; values fade in with the context answer. |
| 29 | Signed out | "Log in to LeetLog" button (new tab to `/login`); the panel refreshes when the tab gets focus again. Typed text is kept. |
| 30 | Save fails (offline, server) | Text kept, error line, Save becomes Retry (ui-rules: never lose typed work). |
| 31 | Saved | The panel shows the logged state with "Open in Tracker" (`/tracker?problem=<id>`) and closes itself only when the user closes it. |
| 32 | Closing with text typed | Kept per problem in session storage until Save or the browser closes. |
| 33 | Keyboard and a11y | Panel is a labelled dialog; Esc closes it; Ctrl/Cmd+Enter saves; focus returns to the page on close. |
| 34 | Theme | Light or dark from the system setting. ⟲ revisit: follow the LeetLog theme. |
| 35 | Demo cookie only | Treated as signed out (the Demo is read-only). |

## Out of scope

Chrome Web Store listing, Firefox, leetcode.cn, Templates/Patterns links in the panel, editing earlier Attempts, syncing past submissions, uploading code.

## ADR

ADR 0018: the extension signs in with the site's session cookie.
