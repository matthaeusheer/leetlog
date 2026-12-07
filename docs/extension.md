# Extension (leetlog.dev)

- The [Extension](../GLOSSARY.md#extension) for Chrome and Brave: logs Attempts from LeetCode and NeetCode problem pages; reads the LeetCode and NeetCode history for the [Import](../GLOSSARY.md#import) page.
- Signed in = the browser is logged in to LeetLog ([ADR 0018](adr/0018-extension-signs-in-with-the-site-session.md)).
- Design record: [specs/browser-extension-grill.md](specs/browser-extension-grill.md).

## Build per environment

| LeetLog | Command |
|---|---|
| Every deployment (Vercel, `pnpm build`) | Built first by `pnpm build`, for the deployment's own origin |
| Production (default) | `devbox run -- pnpm ext:build` |
| Test | `LEETLOG_URL=https://test.leetlog.dev devbox run -- pnpm ext:build` |
| Local (`next dev`) | `LEETLOG_URL=http://localhost:3000 devbox run -- pnpm ext:build` |

- Output: `extension/dist/` (unpacked), `extension/leetlog-extension.zip`, `public/extension/leetlog-extension.zip`. All git-ignored.
- Origin: `LEETLOG_URL`, else as `siteUrl()` (`NEXT_PUBLIC_SITE_URL` → preview host → `https://leetlog.dev`). The only LeetLog origin the build talks to, and its host permission.
- Name in Chrome: `leetlog.dev` for `https://leetlog.dev`; any other origin → `leetlog.dev (<host>)`, e.g. `leetlog.dev (test.leetlog.dev)`, `leetlog.dev (localhost:3000)`.
- Download: Settings → Browser Extension → `/extension/leetlog-extension.zip` (signed in). `next dev` serves the last `ext:build`.
- Test needs the Vercel Authentication cookie: open `test.leetlog.dev` once in that browser.

## Load unpacked

| Browser | Steps |
|---|---|
| Chrome | `chrome://extensions` → Developer mode → Load unpacked → `extension/dist` |
| Brave | `brave://extensions` → Developer mode → Load unpacked → `extension/dist` |

- From the download (Settings): unzip, same steps, the unzipped folder instead of `extension/dist`.
- Optional: pin leetlog.dev from the toolbar's puzzle icon.
- After a rebuild: the reload icon on the extension's card, then reload open problem pages.

## Pieces

| Piece | File | Runs in |
|---|---|---|
| Detector | `extension/src/detector/` (`submissions.ts` pure) | leetcode.com, neetcode.io: main world, `document_start` |
| Content script | `extension/src/page/` | leetcode.com, neetcode.io: isolated world; acts on `/problems/<slug>` |
| Background worker | `extension/src/background.ts` | Service worker: the only caller of LeetLog |
| Log panel | `extension/src/panel/` | In-page card iframe (`?mode=page`) or toolbar popup |
| Panel ↔ page messages | `extension/src/panel-messages.ts` (pure) | Content script, in-page panel |
| Session state per problem | `extension/src/problem-state.ts` | Background, `chrome.storage.session` |
| Submissions not yet sent | `extension/src/submission-buffer.ts` | Background, `chrome.storage.session` |
| Problem table | `extension/src/data/problem-table.json` | Content script, panel, background (Import) |
| Import bridge | `extension/src/import/bridge-content.ts` (`page-bridge.ts` pure) | LeetLog origin, whole site: isolated world |
| Import read | `extension/src/import/importer.ts`, `leetcode-reader.ts`, `neetcode-reader.ts` (pure) | Background |
| Import fetch | `extension/src/import/tab-fetch.ts` | Content script, leetcode.com and neetcode.io |
| NeetCode token | `extension/src/import/neetcode-token.ts` (pure), `page/firebase-store.ts` | Detector captures; neetcode.io content script keeps (memory) |
| Import cache | `extension/src/import/history-cache.ts` | Background, `chrome.storage.local`, per site |

Permissions: `storage`, `scripting` (only into its hosts: the Import bridge in LeetLog tabs open at install or update, no reload); hosts `leetcode.com`, `neetcode.io`, the `LEETLOG_URL` origin. No `tabs`, `cookies`, `<all_urls>`.

- Import tabs without `tabs`: `tabs.query({url})` matches via the sites' host permissions; `tabs.create`, `tabs.remove`, `tabs.sendMessage` need none.

## How detection works

| Site | Judged submit ([Submission](../GLOSSARY.md#submission)) | Ignored |
|---|---|---|
| LeetCode | `POST /problems/<slug>/submit/` → `submission_id`; `GET /submissions/detail/<id>/check/` with `state: SUCCESS` and a `status_msg` | Run code (`interpret_solution`, `runcode_…` ids), an id already reported |
| NeetCode | `POST /api/executeCodeFunctionHttp` answer with `data.status.description`; slug from the request's `problemId` | `runCodeFunctionHttp` |

| Field | LeetCode | NeetCode |
|---|---|---|
| Code, language | submit request `typed_code`, `lang` (else the check's `lang`) | request `data.rawCode`, `data.lang` |
| Verdict | `status_msg` | `data.status.description` |
| Tests passed / total | `total_correct` / `total_testcases` | `correct_test_case_count` / `test_case_count` |
| Runtime, memory | `runtime` or `status_runtime` ("4 ms"); `memory` bytes → KB | `time` s → ms; `memory` KB |
| Beats % | `runtime_percentile`, `memory_percentile` | — |
| Failing test | `last_testcase`, `code_output`, `expected_output` | — |
| Error | `full_compile_error` / `full_runtime_error` | `compile_output` / `stderr` |
| Time, id | `task_finish_time` (ms), submission id | now, — |

- Every judged submit (Accepted or not) is a Submission; only an **Accepted** one opens the panel.

- Scripts on the whole site: both are single-page apps, problems are reached from lists without a page load.
- The detector wraps `fetch` and `XMLHttpRequest`, reads clones of those calls only, never changes or delays them.
- Slug fallback: the page's `/problems/<slug>/…`.
- Facts: problem table (LeetCode or NeetCode slug) → LeetCode GraphQL `question(titleSlug)` → slug + tab title.
- **Active time**: seconds the tab is visible, summed per problem across tabs, minutes rounded up. Reset by Save.
- Solved? = **With solutions** if `/solutions`, `/editorial` (LeetCode) or `/solution` (NeetCode) was opened first, else **Yes**.
- No in-page panel if an Attempt for that problem was saved today (session storage, local date).

### Submissions ([ADR 0021](adr/0021-extension-sends-submitted-code.md))

| When | Background |
|---|---|
| Submit, no Save today | Buffered per problem key (≤ 50, latest kept; code over 64 KB kept without code) |
| Save | Buffer sent as `submissions` with `POST /api/extension/attempts`; cleared on success, kept on failure |
| Save refused (400) | Sent again without them: the Attempt is never blocked; dropped if that saves |
| Save OK | Remembers the Attempt id + local date |
| Submit, saved today | `POST /api/extension/submissions` at once (with what is still buffered) |
| Append fails (offline, signed out, 5xx, other 400) | Kept, retried with the next submit |
| Append: Attempt gone | Kept for the next Save |
| Append: Attempt full (50) | Dropped |
| Browser closed | Unsent Submissions gone (session storage) |

- Nothing new in the Log panel: the background adds them to the panel's save.

```mermaid
sequenceDiagram
    participant Site as LeetCode / NeetCode
    participant D as Detector (main world)
    participant C as Content script
    participant B as Background
    participant P as Log panel (in page)
    participant L as LeetLog
    Site->>D: submit / check answer
    D->>C: postMessage {submission, site, slug}
    C->>B: submission → buffer (or append if saved today)
    B-->>L: POST /api/extension/submissions (saved today only)
    Note over C: Accepted only, from here
    C->>B: problem-state (Active time, solutions seen, saved today?)
    B-->>C: state
    C->>P: open card: facts + prefill
    P->>C: height → frame fits the content
    P->>B: context
    B->>L: GET /api/extension/context (session cookie)
    P->>B: save (Save or Ctrl/Cmd+Enter)
    B->>L: POST /api/extension/attempts + buffered submissions
    P->>B: saved → reset Active time, mark today
```

## Import ([#476](https://github.com/matthaeusheer/leetlog/issues/476))

- `/import` → `ping` → content script on the LeetLog origin answers `ready` (only `event.source === window`, same origin; silent once orphaned by a reload, so the page asks to reload).
- `start` → port `import` to the background (accepted from the LeetLog origin only) → `progress` / `history` back to the page (`src/lib/import/bridge.ts`).
- Sites: `leetcode` and `neetcode`, read side by side; one merged history, both states in `sites`.

| Step | Rule |
|---|---|
| Transport | `fetch` in the site's tab, content script. Open tab whose script answers, else a new inactive home page (`https://leetcode.com/`, `https://neetcode.io/`), closed when done. Never a problem page |
| Keep-alive | News to the page at least every 20 s (worker timer), also during a long call |
| Site states | `reading` · `waiting` (60 s back-off, "waiting for the site…") · `done` · `signed_out` · `slowed` · `failed` |
| Never endless | A tab call > 30 s → `failed`. Port lost mid-read → bridge posts `failed` for what was under way. Page: 60 s without news → same. All offer Retry |
| Installed / updated | Open `/import` tabs reload by themselves (content scripts start only in pages loaded after) |
| To the page | `progress` after each step; `history` (both sites merged, with code) ≤ every 10 s and whenever a site stops |
| Every page left | Reads stop, our tabs close |
| Retry (`start` again) | During a read: stopped sites (failed, slowed, signed out) read again at once, next to the one still reading; else joins it. Per site, resumes a stopped one where it stopped if < 10 min old (worker alive), else from the start |
| Cache | Per site, whole history, 24 h, `storage.local`; skipped over quota; wins over a new read that day (Retry after a NeetCode log-in reads NeetCode only). Submission ids kept by `external_id` |

### LeetCode

| Step | Rule |
|---|---|
| Auth | First-party cookies |
| Request | `GET /api/submissions/?offset&limit=20&lastkey=` only |
| Pacing | Background: 2 s per page; 403 → `waiting` 60 s, same offset, 3×, then `slowed`; 401 → `signed_out`; other → `failed` |

| Row field | Submission |
|---|---|
| `id` | `external_id`; `id` = uuid (stable via the cache) |
| `title_slug` | Problem key `leetcode:<slug>`; facts from the problem table, else title + slug, no number |
| `timestamp` (Unix s) | `submitted_at` |
| `status` 10/11/12/13/14/15/20 | accepted / wrong_answer / memory / output / time limit / runtime_error / compile_error; else other |
| `runtime` "49 ms", `memory` "18.9 MB" | ms; KB (× 1024); "N/A" → null |
| `lang`, `code` | language, code |

- Rows LeetLog would refuse are skipped (`readSubmission`), so one odd row never blocks the history.

### NeetCode ([#513](https://github.com/matthaeusheer/leetlog/issues/513))

| Step | Rule |
|---|---|
| Token | Firebase ID token. Detector (main world) reads `Authorization: Bearer` off the page's own `neetcode.io/api/*` calls → content script (`window.postMessage` within the page, which holds the token anyway); else Firebase's IndexedDB `firebaseLocalStorageDb` (`stsTokenManager.accessToken`, unexpired; never created). Memory only, in the neetcode.io content script: the background never sees it |
| Calls | `POST /api/callableFunctionHttp` `{data: {functionId: "getUserStreakData"}}` → active UTC days (newest first) → `getUserDailyActivity` `{date}` per day → problem ids → `POST /api/getProblemMetadataFunctionHttp` `{data: {problemId}}` per problem. Nothing else; nothing that writes |
| Pacing | Background: 300 ms between calls; 429/403/5xx → `waiting` 60 s, same call, 3×, then `slowed`; a problem it can't give (4xx, no history, id not a slug) skipped; other → `failed` |
| Signed out | No token, or 401 twice (the tab drops a refused token and looks again; 3 s between) → `signed_out` |

| `submissionHistory` entry | Submission |
|---|---|
| problem id + `date` | `external_id` = `<problemId>:<ISO time>`; `id` = uuid (stable via the cache) |
| problem id (NeetCode slug) | Problem key `neetcode:<slug>`; facts from the problem table (LeetCode number, name), else the day's `problemName` + difficulty, no number |
| `statusDescription` | Judge0 words, as the detector (`Runtime Error (NZEC)` → runtime_error) |
| `time` s, `memory` KB | ms; KB |
| `language`, `code` | language, code |

- Request and answer wrappers (`data`/`result`) are read leniently: unverified against a signed-in account beyond the research doc.

```mermaid
sequenceDiagram
    participant P as /import (LeetLog)
    participant C as Import bridge (content script)
    participant B as Background
    participant T as leetcode.com tab (content script)
    participant N as neetcode.io tab (content script, token)
    P->>C: ping
    C-->>P: ready
    P->>C: start
    C->>B: port "import": start
    B->>B: per site: cache < 24 h? → done
    par LeetCode
        B->>T: import-ping (open tab, else new inactive tab)
        loop every 2 s until has_next false
            B->>T: import-page offset
            T-->>B: status + body (GET /api/submissions/)
        end
    and NeetCode
        B->>N: import-ping (open tab, else new inactive tab)
        loop every 300 ms: streak, each day, each problem
            B->>N: import-neetcode call
            N-->>B: status + body (POST with Bearer token)
        end
    end
    B-->>C: progress / history (both sites)
    C-->>P: postMessage
    B->>B: cache per site, close our tabs
```

## In-page panel

- Closed shadow root → iframe of `panel.html`. Site CSS and scripts can't reach the form.
- Card at the top right, 12px from the edges, `min(400px, 100vw - 24px)`, top z-index, LeetLog radius + popover shadow; fades and slides in (none with reduced motion).
- Height: panel → page origin (`panel-messages.ts`); accepted only from its own frame, extension origin.
- Frame = content height, at most viewport − margins (`card-size.ts`); beyond that the form scrolls inside.
- Reflection: fixed height (popup: fills the 600px).
- Fades in once first sized (fallback 1.5 s); grows or shrinks with its content after that.
- Labelled dialog "Log an attempt"; Reflection focused; Esc / Close → focus back where it was.
- Second accept while open: nothing changes, typed text stays.

## One panel at a time

- Toolbar popup on a problem page: starts on that problem; elsewhere: the search.
- Popup only: "Import history" (top right) → `${LEETLOG_URL}/import`, new tab.
- Opening it closes the in-page panel; nothing reopens when the popup closes.
- Card on another problem (left open across in-app navigation): it closes too, its draft stays for that problem.
- Typed text carries over (drafts per problem, session storage):

```mermaid
sequenceDiagram
    participant Pop as Toolbar popup
    participant C as Content script
    participant P as In-page panel
    Pop->>C: problem?
    C->>P: flush
    P->>P: wait for draft writes
    P->>C: flushed (or 500 ms)
    C->>C: close the card
    C-->>Pop: facts + prefill
    Pop->>Pop: load the draft
```

## What leaves the browser

| To | What |
|---|---|
| LeetLog | Problem facts, the form (date, minutes taken, Solved?, redo date, Reflection) |
| LeetLog, only with a Save | Each judged submit: code, language, verdict, tests, runtime, memory, beats %, failing test, error, time, LeetCode submission id |
| LeetCode | GraphQL question query (slug), only for problems outside the table; `GET /api/submissions/` pages, only on Import |
| NeetCode | Only on Import: `getUserStreakData`, `getUserDailyActivity`, `getProblemMetadataFunctionHttp` (read calls), with the page's own token |
| LeetLog's Import page | The LeetCode and NeetCode history read (code included; never the token); the page decides what is sent to LeetLog |
| Nobody | Run code, browsing |

## Regenerate the problem table

- `devbox run -- pnpm ext:problems` → `extension/src/data/problem-table.json` (from NeetCode's app bundle; nothing executed).
- Review the diff, then `pnpm ext:build`.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "Log in to LeetLog" | Signed out, or the Demo → log in to the build's LeetLog, same browser profile |
| Brave: always signed out | Shields block LeetLog's cookies → Shields on the LeetLog site: cookies allowed, not "Block all" |
| Test build signed out | No Vercel Authentication cookie → open `test.leetlog.dev` once |
| Toolbar popup opens seconds late or not at all (button highlighted) | Chrome/Brave on macOS bug, not the Extension (since Sept 2026, hits every extension's popup) → wait for a browser update; logging on problem pages and Import don't need the popup |
| No panel on accept | Saved today already; or tab opened before install/reload → reload the tab |
| LeetCode changed its API | Detector sees nothing, or Submissions miss fields → record new submit/check answers in `submissions.test.ts`, adapt `submissions.ts` |
| Wrong problem or no number | Not in the table, GraphQL failed → regenerate the table; pick the Problem in the popup |
| /import: "Import needs the Browser Extension" | Extension built for another LeetLog origin → install that site's copy. A build before `scripting` (installed while LeetLog was open) → reload the page |
| Test keeps asking for the Extension | Installed copy is for another site (Chrome shows its name: `leetlog.dev` vs `leetlog.dev (test.leetlog.dev)`) → install the copy from that site's Settings |
| Import: "waiting for the site…" for minutes | The site asked to slow down: 60 s per wait, up to 3 per call, then `slowed` with Retry |
| Import: LeetCode "failed" | No leetcode.com tab could be opened or answered (e.g. a bot check) → open leetcode.com, then Retry |
| Import: LeetCode "slowed" | Three 403s in a row → wait a minute, Retry (resumes) |
| Import: "LeetLog can't be reached" | Server call failed twice (tried again after 1.5 s); cause in the browser console. A redeploy since the page loaded reloads it once instead (`call-action.ts`); twice in 30 s → "LeetLog was updated. Reload the page." |
| Import: nothing new from today | History cached for 24 h (panel decision) → import again the next day |
