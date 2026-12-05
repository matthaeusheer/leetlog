# Extension (leetlog.dev)

- Chrome/Brave add-on: logs Attempts from LeetCode and NeetCode problem pages. Glossary: [Extension](../GLOSSARY.md#extension).
- Signed in = the browser is logged in to LeetLog ([ADR 0018](adr/0018-extension-signs-in-with-the-site-session.md)).
- Design record: [specs/browser-extension-grill.md](specs/browser-extension-grill.md).

## Build per environment

| LeetLog | Command |
|---|---|
| Production (default) | `devbox run -- pnpm ext:build` |
| Test | `LEETLOG_URL=https://test.leetlog.dev devbox run -- pnpm ext:build` |
| Local | `LEETLOG_URL=http://localhost:3000 devbox run -- pnpm ext:build` |

- Output: `extension/dist/` (unpacked), `extension/leetlog-extension.zip`. Both git-ignored.
- `LEETLOG_URL` = the only LeetLog origin the build talks to, and its host permission.
- Test needs the Vercel Authentication cookie: open `test.leetlog.dev` once in that browser.

## Load unpacked

| Browser | Steps |
|---|---|
| Chrome | `chrome://extensions` → Developer mode → Load unpacked → `extension/dist` |
| Brave | `brave://extensions` → Developer mode → Load unpacked → `extension/dist` |

- After a rebuild: the reload icon on the extension's card, then reload open problem pages.

## Pieces

| Piece | File | Runs in |
|---|---|---|
| Detector | `extension/src/detector/` (`submissions.ts` pure) | Problem page, main world, `document_start` |
| Content script | `extension/src/page/` | Problem page, isolated world |
| Background worker | `extension/src/background.ts` | Service worker: the only caller of LeetLog |
| Log panel | `extension/src/panel/` | Drawer iframe (`?mode=drawer`) or toolbar popup |
| Session state per problem | `extension/src/problem-state.ts` | Background, `chrome.storage.session` |
| Problem table | `extension/src/data/problem-table.json` | Content script, panel |

Permissions: `storage`; hosts `leetcode.com`, `neetcode.io`, the `LEETLOG_URL` origin. No `tabs`, `scripting`, `cookies`, `<all_urls>`.

## How detection works

| Site | Accepted submission | Ignored |
|---|---|---|
| LeetCode | `POST /problems/<slug>/submit/` → `submission_id`; `GET /submissions/detail/<id>/check/` with `state: SUCCESS`, `status_msg: Accepted` | Run code (`interpret_solution`, `runcode_…` ids), wrong answers, an id already reported |
| NeetCode | `POST /api/executeCodeFunctionHttp` answer `data.status.description: Accepted`; slug from the request's `problemId` | `runCodeFunctionHttp`, wrong answers |

- The detector wraps `fetch` and `XMLHttpRequest`, reads clones of those calls only, never changes or delays them.
- Slug fallback: the page's `/problems/<slug>/…`.
- Facts: problem table (LeetCode or NeetCode slug) → LeetCode GraphQL `question(titleSlug)` → slug + tab title.
- **Active time**: seconds the tab is visible, summed per problem across tabs, minutes rounded up. Reset by Save.
- Solved? = **With solutions** if `/solutions`, `/editorial` (LeetCode) or `/solution` (NeetCode) was opened first, else **Yes**.
- No drawer if an Attempt for that problem was saved today (session storage, local date).

```mermaid
sequenceDiagram
    participant Site as LeetCode / NeetCode
    participant D as Detector (main world)
    participant C as Content script
    participant B as Background
    participant P as Log panel (drawer)
    participant L as LeetLog
    Site->>D: submit / check answer
    D->>C: postMessage {accepted, site, slug}
    C->>B: problem-state (Active time, solutions seen, saved today?)
    B-->>C: state
    C->>P: open drawer: facts + prefill
    P->>B: context
    B->>L: GET /api/extension/context (session cookie)
    P->>B: save (Save or Ctrl/Cmd+Enter)
    B->>L: POST /api/extension/attempts
    P->>B: saved → reset Active time, mark today
```

## Drawer

- Closed shadow root → iframe of `panel.html`. Site CSS and scripts can't reach the form.
- Right edge, full height, `min(400px, 100vw)`, top z-index; slides in (none with reduced motion).
- Labelled dialog "Log an attempt"; Reflection focused; Esc / Close → focus back where it was.
- Second accept while open: nothing changes, typed text stays.
- Toolbar popup on a problem page: starts on that problem; elsewhere: the search.

## What leaves the browser

| To | What |
|---|---|
| LeetLog | Problem facts, the form (date, minutes, Solved?, Redo, Reflection) |
| LeetCode | GraphQL question query (slug), only for problems outside the table |
| Nobody | Code, submission results, browsing |

## Regenerate the problem table

- `devbox run -- pnpm ext:problems` → `extension/src/data/problem-table.json` (from NeetCode's app bundle; nothing executed).
- Review the diff, then `pnpm ext:build`.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "Log in to LeetLog" | Signed out, or the Demo. Log in on the build's LeetLog in the same browser profile. |
| Brave: always signed out | Shields block LeetLog's cookies. Shields on the LeetLog site → cookies allowed (not "Block all"). |
| Test build signed out | Open `test.leetlog.dev` once (Vercel Authentication cookie). |
| No drawer on accept | Already saved today for that problem; or the page was opened before install/reload → reload it. |
| No drawer after navigating from a list | The scripts load on `/problems/*` pages only: reload the problem page. |
| LeetCode changed its API | Detector sees nothing. Record the new submit/check answers, add them to `submissions.test.ts`, adapt `submissions.ts`. |
| Wrong problem or no number | Not in the table and GraphQL failed. Regenerate the table; pick the Problem in the popup. |
