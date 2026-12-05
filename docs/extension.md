# Extension (leetlog.dev)

- The [Extension](../GLOSSARY.md#extension) for Chrome and Brave: logs Attempts from LeetCode and NeetCode problem pages.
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
| Problem table | `extension/src/data/problem-table.json` | Content script, panel |

Permissions: `storage`; hosts `leetcode.com`, `neetcode.io`, the `LEETLOG_URL` origin. No `tabs`, `scripting`, `cookies`, `<all_urls>`.

## How detection works

| Site | Accepted submission | Ignored |
|---|---|---|
| LeetCode | `POST /problems/<slug>/submit/` → `submission_id`; `GET /submissions/detail/<id>/check/` with `state: SUCCESS`, `status_msg: Accepted` | Run code (`interpret_solution`, `runcode_…` ids), wrong answers, an id already reported |
| NeetCode | `POST /api/executeCodeFunctionHttp` answer `data.status.description: Accepted`; slug from the request's `problemId` | `runCodeFunctionHttp`, wrong answers |

- Scripts on the whole site: both are single-page apps, problems are reached from lists without a page load.
- The detector wraps `fetch` and `XMLHttpRequest`, reads clones of those calls only, never changes or delays them.
- Slug fallback: the page's `/problems/<slug>/…`.
- Facts: problem table (LeetCode or NeetCode slug) → LeetCode GraphQL `question(titleSlug)` → slug + tab title.
- **Active time**: seconds the tab is visible, summed per problem across tabs, minutes rounded up. Reset by Save.
- Solved? = **With solutions** if `/solutions`, `/editorial` (LeetCode) or `/solution` (NeetCode) was opened first, else **Yes**.
- No in-page panel if an Attempt for that problem was saved today (session storage, local date).

```mermaid
sequenceDiagram
    participant Site as LeetCode / NeetCode
    participant D as Detector (main world)
    participant C as Content script
    participant B as Background
    participant P as Log panel (in page)
    participant L as LeetLog
    Site->>D: submit / check answer
    D->>C: postMessage {accepted, site, slug}
    C->>B: problem-state (Active time, solutions seen, saved today?)
    B-->>C: state
    C->>P: open card: facts + prefill
    P->>C: height → frame fits the content
    P->>B: context
    B->>L: GET /api/extension/context (session cookie)
    P->>B: save (Save or Ctrl/Cmd+Enter)
    B->>L: POST /api/extension/attempts
    P->>B: saved → reset Active time, mark today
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
| LeetCode | GraphQL question query (slug), only for problems outside the table |
| Nobody | Code, submission results, browsing |

## Regenerate the problem table

- `devbox run -- pnpm ext:problems` → `extension/src/data/problem-table.json` (from NeetCode's app bundle; nothing executed).
- Review the diff, then `pnpm ext:build`.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "Log in to LeetLog" | Signed out, or the Demo → log in to the build's LeetLog, same browser profile |
| Brave: always signed out | Shields block LeetLog's cookies → Shields on the LeetLog site: cookies allowed, not "Block all" |
| Test build signed out | No Vercel Authentication cookie → open `test.leetlog.dev` once |
| No panel on accept | Saved today already; or tab opened before install/reload → reload the tab |
| LeetCode changed its API | Detector sees nothing → record new submit/check answers in `submissions.test.ts`, adapt `submissions.ts` |
| Wrong problem or no number | Not in the table, GraphQL failed → regenerate the table; pick the Problem in the popup |
