# LeetCode and NeetCode: reading a signed-in user's own history

Research for [#476](https://github.com/matthaeusheer/leetlog/issues/476) "Import from LeetCode". Checked 2026-12-06. Both APIs are unofficial and undocumented and can change without notice.

## Bottom line for #476

Updated with the [signed-in check](#signed-in-check-2026-12-06) (owner's account, Claude in Chrome).

- **LeetCode: REST `/api/submissions/?offset&limit=20`**: all problems, `has_next`, **code on every row**. Max 20 a page; **2 s between requests** (faster → 403 "You do not have permission…", clears within ~1 min). GraphQL `submissionList` as fallback (no code, no burst limit seen).
- **Match by slug**: `question_id` is internal, `frontend_id` is a per-user counter. `userProgressQuestionList` has the real number.
- **Minutes**: no stored duration on either site that can be read back. Null.
- **NeetCode: in.** Own judge, own API behind a Firebase Bearer token (captured from the page). Active days → per-day activity → per-problem history with code. No limit hit at 0 s; pace 250–500 ms. No submission id: key = problem + date. Slugs differ from LeetCode's.

Legend: **V** = seen live (unauthenticated probe), **S** = seen in source (bundle or open-source client), **U** = unverified (needs a signed-in account).

## What the Extension already does

| Piece | Today | Source |
|---|---|---|
| LeetCode GraphQL | `question(titleSlug)` from the content script: `fetch("https://leetcode.com/graphql", {credentials: "include"})`, no CSRF header. Works in production | `extension/src/page/content.ts` L30-L38 |
| LeetCode submit | Reads `/problems/<slug>/submit/` and `/submissions/detail/<id>/check/` (`task_finish_time` ms, `status_msg`, `memory` bytes) | `extension/src/detector/submissions.ts` |
| NeetCode submit | Reads `POST /api/executeCodeFunctionHttp` (Judge0-style `status.description`) | same |
| NeetCode catalog | `main.<hash>.js` parsed as text | `scripts/build-problem-table.ts` |
| History import | Nothing yet | — |

## LeetCode

### 1. Submission history

| Endpoint | Scope | Paging | Code? | Notes |
|---|---|---|---|---|
| GraphQL `submissionList(offset: Int, limit: Int, lastKey: String, questionSlug: String)` | **All problems**; one problem with `questionSlug` | `offset`, `limit`, `lastKey` → `lastKey`, `hasNext` | **No** | **Use this.** Args and types V. Anonymous → `{lastKey:null, hasNext:null, submissions:null}` V |
| GraphQL `questionSubmissionList(offset, limit, lastKey, questionSlug, status: Int, lang: Int)` | One problem (the problem page's Submissions tab, U) | same | No | Adds `status` and `lang` filters V |
| REST `GET /api/submissions/?offset=&limit=&lastkey=` | All problems | `has_next`, offset (+`lastkey`, U) | **Yes, `code` per row** (S, leetcode-export) | **Cloudflare JS challenge** for non-browser clients (403 "Just a moment…") V; from a real tab U |
| GraphQL `recentSubmissionList(username, limit)` / `recentAcSubmissionList` | Public, any user | — | No | **Capped at 20** even with `limit:100` V. Not enough for an import |

Fields of `submissionList` rows (type `SubmissionDumpNode`, the same type as `recentSubmissionList`, so values seen live on a public profile):

| Field | Live example | Meaning |
|---|---|---|
| `id` | `"2210886503"` (string) | Submission id = `external_id` for idempotency. V |
| `timestamp` | `"1796572804"` (string) | **Unix seconds, UTC.** Convert to the user's local day. V (S: LeetCode-Query `* 1000`) |
| `status` | `10` | Int code, see the table below. V |
| `statusDisplay` | `"Accepted"` | Same words as the detector's `VERDICTS`. V |
| `lang` / `langName` | `"java"` / `"Java"` | V |
| `runtime` | `"2 ms"` (string) | Parse like `status_runtime`. V |
| `memory` | `"46.4 MB"` (string) | **MB text**, not bytes like the check answer. V |
| `title`, `titleSlug` | `"k-step-array-simulation"` | Match the catalog by slug. V |
| `url` | `"/submissions/detail/<id>/"` | V |
| `isPending` | `"Not Pending"` | Text, not a boolean. V |
| `time` | `"8 minutes"` | Relative text; ignore. V |
| `frontendId` | `147`, `227, 226, 225…` | **Not the problem number** (`k-step-array-simulation` is #4134). Looks like a per-user counter. Do not use. V |
| `notes`, `hasNotes`, `flagType`, `topicTags` | `""`, `false`, `"WHITE"`, `[]` | V |
| `code`, `questionId`, `compareResult` | — | **Not on this type** (validation error) V |

Status codes (`status` / `statusCode`): S, [skygragon helper.js L108-L121](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/helper.js#L108-L121); 10 = Accepted also V.

| Code | Verdict | Code | Verdict |
|---|---|---|---|
| 10 | Accepted | 15 | Runtime Error |
| 11 | Wrong Answer | 16 | Internal Error |
| 12 | Memory Limit Exceeded | 20 | Compile Error |
| 13 | Output Limit Exceeded | 21 | Unknown Error |
| 14 | Time Limit Exceeded | | |

Pagination:

- LeetCode-Query pages with `limit` ≤ 20 and `offset += 20` until `hasNext` is false. It also de-duplicates by id, which hints at overlap between pages (S, [leetcode.ts L146-L189](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/leetcode.ts#L146-L189)).
- leetcode-export (REST) pages 20 at a time by offset, with **5 s sleep** per page (S, [leetcode.py L144-L181](https://github.com/NeverMendel/leetcode-export/blob/000df7a51863be605b368642e120a3534f4bdee5/leetcode_export/leetcode.py#L144-L181)).
- leetcode.cn's query passes `lastKey` back each page (S, [user-problem-submissions.graphql](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/graphql/leetcode-cn/user-problem-submissions.graphql)).
- Max page size, whether `offset` alone reaches the full history, and what `lastKey` encodes: **U**.
- Order: newest first (S, leetcode-export warns if not); U for GraphQL.
- **Gotcha (V)**: write `lastKey: null` as a **variable**, not a literal. The `null` literal is a syntax error on LeetCode's GraphQL parser. Without a CSRF token it comes back as **HTTP 499 with Django's "CSRF verification failed" page**; with the token it is a 400 syntax error.

### 2. Per-problem progress

| Query | Fields | Notes |
|---|---|---|
| `userProgressQuestionList(filters: {skip, limit, questionStatus: ProgressQuestionStatusEnum, difficulty: [DifficultyDescribedEnum]})` | `totalNum`; `questions { frontendId title titleSlug difficulty lastSubmittedAt numSubmitted questionStatus lastResult topicTags }` | Exists on .com (anonymous → `null`, no error) V. Enum values `SOLVED`, `ATTEMPTED` (S, LeetCode-Query comment). Good cross-check: `numSubmitted` per problem vs what was paged. Format of `lastSubmittedAt`: U |
| `question(titleSlug) { status note }` | `status` (ac/notac, U), `note` = the user's problem note | Both fields exist, `null` anonymous V |
| `userProgressCalendarV2(year: Int!, queryType: ProgressCalendarQueryTypeEnum!)` | Calendar | Exists V; shape U |
| `matchedUser(username) { submissionCalendar }` | `{unix-day: count}` JSON text | Public V; counts only |
| `allProgress` | ? | Exists, `null` anonymous V |

No `firstSubmittedAt` on progress rows (V).

### 3. Code for one submission

| Query | Returns | Cost |
|---|---|---|
| **`lastAcSubmission(questionSlug: String!)`** → `SubmissionDetailsNode` | Latest Accepted of that problem, incl. `code`, `timestamp`, `lang{name}`, `runtime`, `memory`, `statusCode` | 1 call per **Problem**. Exists, anonymous → `null` V. This matches decision 3 exactly. Real data U |
| `submissionDetails(submissionId: Int!)` | `code`, `timestamp`, `statusCode`, `lang{name verboseName}`, `runtime`, `runtimeDisplay`, `runtimePercentile`, `memory` (Int, U bytes), `memoryDisplay`, `memoryPercentile`, `question{questionId titleSlug questionFrontendId}`, `notes`, `totalCorrect`, `totalTestcases`, `lastTestcase`, `codeOutput`, `expectedOutput`, `runtimeError`, `compileError` | 1 call per submission. Fields V (validation passes; `elapsedTime` and `timeSpent` rejected); someone else's id → `null` V. Field list S: [submission-detail.graphql](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/graphql/submission-detail.graphql) |
| HTML `/submissions/detail/<id>/` scraped for `submissionCode:` | Code | Old way (S, [skygragon L334-L349](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/plugins/leetcode.js#L334-L349)); avoid |
| REST list rows | `code` on every row | S ([leetcode_rest.py L13-L28](https://github.com/NeverMendel/leetcode-export/blob/000df7a51863be605b368642e120a3534f4bdee5/leetcode_export/leetcode_rest.py#L13-L28)); possibly free code, but heavier pages and Cloudflare (U from a tab) |

- For N solved Problems: pages ≈ submissions / 20, plus N `lastAcSubmission` calls.
- Alternative: take the newest Accepted id per slug from the history, then call `submissionDetails`. Same count of calls.

### 4. Auth

| Item | Finding |
|---|---|
| Cookies | `LEETCODE_SESSION` (session) + `csrftoken`. Every client sends both (S: [LeetCode-Query L320-L335](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/leetcode.ts#L320-L335), [skygragon L23-L28](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/plugins/leetcode.js#L23-L28), [clearloop L41-L49](https://github.com/clearloop/leetcode-cli/blob/edebd45fcbfcc3bf0177a9cf10c43ee6f4587518/src/plugins/leetcode.rs#L41-L49)) |
| `csrftoken` | Set on any `/graphql` response (`SameSite=Lax; Secure`, 1 year) V |
| `x-csrftoken` | Valid queries pass without it anonymously V. When Django's CSRF check does run, it needs cookie + header + a same-site **Referer/Origin** (no Referer, header only, or a foreign Referer → 499; Origin alone passes) V. Safe default: send `x-csrftoken: <cookie value>` |
| Content script fetch | Works: our `question` query today; LeetHub 3.0 calls `submissionDetails` from an isolated-world content script with only `content-type` (S, [leetcode.js L1122-L1135](https://github.com/raphaelheinz/LeetHub-3.0/blob/5a98f8f41c8e7248304fcd6da1f8f1ab67dccc58/src/js/leetcode.js#L1122-L1135), [manifest.json L24-L48](https://github.com/raphaelheinz/LeetHub-3.0/blob/5a98f8f41c8e7248304fcd6da1f8f1ab67dccc58/manifest.json#L24-L48)). `csrftoken` is not HttpOnly (V, its `set-cookie`), so `document.cookie` can read it |
| Signed in? | `userStatus { isSignedIn username }` → `false, ""` anonymous V. Use it as the pre-check |
| leetcode.cn | Separate site and accounts; `submissionDetail(submissionId: ID!)` (singular, different fields), `submissionList` with `lang`, `status: SubmissionStatusEnum` (S, LeetHub L1074-L1116; LeetCode-Query cn graphql) |

### 5. Rate limits and anti-bot

| Observation | Status |
|---|---|
| `/graphql`: 40 anonymous POSTs back to back → all 200, no 429 | V |
| HTML pages and REST `/api/*` (`/api/submissions/`, `/api/problems/all/`) → Cloudflare challenge 403 for curl | V |
| GraphQL without `User-Agent` or `Referer` → 200 | V |
| LeetCode-Query default limiter: 20 req / 10 s, 2 concurrent | S, [mutex.ts L105](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/mutex.ts#L105) |
| leetcode-export: 5 s between REST pages | S |
| Thresholds for signed-in history paging, and what a block looks like (429? 403? empty page?) | U |

- Plan: 1 request at a time, ~1/s, exponential backoff on 429/403/499, stop and offer "continue with what was read" (story 15).

### 6. Time spent

- **No server-side duration found.** `timeSpent` / `elapsedTime` are rejected on `SubmissionDumpNode`, `SubmissionDetailsNode`, `UserProgressQuestionNode` and `Query`; the name search suggests nothing like it (V).
- The problem-page timer/stopwatch: probably client-only (localStorage), **U**.
- Notes do exist and could be imported later: `question.note`, `submissionDetails.notes`, `notes(first) { totalCount edges { node { title content createdAt updatedAt } } }` (V that they exist; contents U).
- So decision 5 (minutes null) holds; there is nothing better to use.

## NeetCode

| Topic | Finding | Status |
|---|---|---|
| Backend | Firebase project `neetcode-dd170` (Auth, Cloud Functions, Firestore SDK bundled). App calls go to `https://neetcode.io/api/<function>` with `{data: {...}}` and **`Authorization: Bearer <Firebase ID token>`** from `auth.currentUser.getIdToken()` | S (`main.<hash>.js`) |
| Cookies? | No: anonymous call → `401 {"error":{"message":"Please sign in first.","status":"UNAUTHENTICATED"}}` | V |
| Judging | **NeetCode judges itself**: `executeCodeFunctionHttp({problemId, rawCode, lang})`, Judge0-style answer. No LeetCode proxy; leetcode.com appears only as links for problems without a NeetCode page | S |
| Completion | `callableFunctionHttp {functionId: "getCompletedProblems"}`, `markProblemComplete {topic, problem}`; local copy in localStorage `completed-problem-list` = `{topic: [problem links]}`, **no dates** | S |
| Dated history | `getUserStreakData` → `{joined, activityByDate: {"YYYY-MM-DD" (UTC): {count}}}`; `getUserDailyActivity {date}` → `{submissions: [{problemId, problemName, timestamp, status, language, time, memory, difficulty, v2SubmissionIndex}], totalSubmissions, acceptedCount}`. This is the `/activity/<date>` page | S |
| Per-problem history | Problem page "Submissions" tab with code (`copySubmissionCodeToEditor(t.code)`), `clearProblemHistory`; data source probably `getUserCode {problemId}` | S (tab), U (source) |
| **Time spent** | On each accepted submit the app sends `saveProblemAttemptSession {problemId, sessionStartedAt, completedAt, timeSpentMs, attemptCount, openedSolutions, usedHints, soloSolve, language, …}`. **No read function seen** for these | S |
| What a content script on neetcode.io can read | localStorage `completed-problem-list` (no dates). For the rest it needs the Firebase ID token (Firebase keeps it in IndexedDB `firebaseLocalStorageDb`, U) or main-world access, then one call per active UTC day | S / U |

- So a NeetCode import is possible but costs more: Bearer token handling, day-by-day paging, UTC days (not local days), and no LeetCode submission ids, so a different idempotency key. Now in v1 (owner, after the signed-in check).

## Signed-in check (2026-12-06)

Owner's account, logged-in Chrome, read-only, values redacted in the page. 49 LeetCode submissions (12 problems, since 2019); 396 NeetCode submissions (26 active days, since 2026-08).

### LeetCode

| Endpoint | Works | Auth | Fields | Paging | Limit |
|---|---|---|---|---|---|
| `GET /api/submissions/?offset&limit&lastkey=` | Yes | Session cookie; 401 without | `id` number, `question_id` (internal), `title`, `title_slug`, `lang`, `timestamp` Unix s, `status` (10 AC, 11 WA, 15 RE), `status_display`, `runtime` "49 ms"/"N/A", `memory` "18.9 MB"/"N/A", **`code`**, `compare_result`, `frontend_id` (per-user counter) | `offset` + `has_next`; `last_key` always empty; reaches the oldest | Max 20 rows. No delay: 403 on request 2. 1 s: 403 after 20. **2 s: 30/30 OK.** No 429, no Cloudflare, no Retry-After |
| GraphQL `submissionList` (no slug) | Yes | Cookie; logged out = 200 with `null` data | as above, `id`/`timestamp` strings, no code requested | `offset` + `hasNext`; `lastKey` null | Max 20. 30/30 with no delay |
| GraphQL `submissionDetails(submissionId: Int!)` | Yes | Cookie | `code`, `runtime` ms, `memory` bytes, percentiles (null when failed), test counts, failing test, errors, `timestamp` (may be +1 s vs list) | One per submission | Not tested |
| GraphQL `userProgressQuestionList(filters:{skip,limit})` | Yes | Cookie | `frontendId` = real number, `titleSlug`, `difficulty`, `lastSubmittedAt` ISO, `numSubmitted`, `questionStatus`, `lastResult` | `skip`/`limit`; 100 accepted | Not tested |

- Time spent: stopwatch is browser-only (`QD_TIMER_STATE`); `qd_solve_session:<slug>` in browser storage; submit code mentions `solve_elapsed_ms` but nothing reads it back; `latestPracticeReplaySession` null for 15 of 16. **No history.**
- Opening a problem page uploads replay events: an import must not open problem pages.

### NeetCode

| Call | Input | Returns |
|---|---|---|
| `POST /api/callableFunctionHttp` `functionId: getUserStreakData` | — | `activityByDate` (count per UTC day), streaks |
| same, `getUserDailyActivity` | `date` (UTC day) | per submission: `problemId`, `problemName`, `difficulty`, `language`, `timestamp` ISO ms, `status`, `time` s (string), `memory` KB |
| `POST /api/getProblemMetadataFunctionHttp` | `problemId` | `submissionHistory[]`: `code`, `date` ISO ms, `statusDescription`, time, memory, percentiles, test counts (~32 KB) |
| `getCompletedProblems` | — | Solved problems as LeetCode URLs by topic, no dates |

- Auth: `Authorization: Bearer <Firebase ID token>`; cookies alone → 401.
- No submission id → key `problemId` + `timestamp`.
- Slugs differ (`duplicate-integer` = `contains-duplicate`); mapping in NeetCode's main script (already parsed by `scripts/build-problem-table.ts`).
- Own judge: NeetCode submissions are not on LeetCode.
- `getUserDailyActivity` also returns `totalSubmissions`, `acceptedCount`; no paging (46 submissions in one day came in one answer); no code, no id.
- Token: ~45 min left when checked (Firebase ID tokens live ~1 h). Only seen in the page's own requests: capture in the main world.
- Whether `submissionHistory[].date` equals the daily-activity `timestamp`: unverified. Use `submissionHistory` as the source.

| Rate limit (30 sequential) | 0 s | 1 s | 2 s | Median at 0 s |
|---|---|---|---|---|
| `getUserDailyActivity` | 30/30 | 30/30 | 30/30 | 203 ms |
| `getProblemMetadataFunctionHttp` | 30/30 | 30/30 | — | 613 ms |

- No limit hit; longer bursts and parallel requests untested. Use sequential, 250–500 ms.
- Hidden tabs throttle `setTimeout` (gaps > 60 s): pace from a worker or the background service worker.

## Owner checklist (signed in, DevTools)

Done: see [Signed-in check](#signed-in-check-2026-12-06).

Run in the console of a leetcode.com tab. Read your own data only; paste the **shapes** (field names, counts, statuses) into #476, not your code.

```js
const gql = (query, variables) => fetch("/graphql/", {
  method: "POST",
  headers: { "content-type": "application/json",
    "x-csrftoken": document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? "" },
  body: JSON.stringify({ query, variables }),
}).then(async (r) => [r.status, await r.json()]);
const LIST = `query($o:Int!,$l:Int!,$k:String){submissionList(offset:$o,limit:$l,lastKey:$k){lastKey hasNext submissions{id timestamp status statusDisplay lang runtime memory titleSlug}}}`;
```

| # | Run | Record |
|---|---|---|
| 1 | `await gql(LIST, {o: 0, l: 20, k: null})` | 200? `hasNext`, `lastKey` format, row count |
| 2 | Same with `l: 50`, `l: 100` | Rows returned = max page size |
| 3 | Page with `lastKey` from each answer vs offset only, until `hasNext` false | Total vs profile's total; does offset-only stop early? |
| 4 | #1 without the `x-csrftoken` header | Still 200? |
| 5 | `await gql("query($s:String!){lastAcSubmission(questionSlug:$s){id timestamp statusCode lang{name} runtime memory code}}", {s: "<a solved slug>"})` | Code present; `memory` unit; `timestamp` unit |
| 6 | `await gql("query($i:Int!){submissionDetails(submissionId:$i){timestamp statusCode memory code}}", {i: <own id>})` | Same |
| 7 | `await gql("query{userProgressQuestionList(filters:{skip:0,limit:5}){totalNum questions{titleSlug lastSubmittedAt numSubmitted questionStatus lastResult}}}")` | `lastSubmittedAt` format, totals |
| 8 | `await fetch("/api/submissions/?offset=0&limit=20&lastkey=").then(r => r.status)` | 200 or Cloudflare? `code` in rows? |
| 9 | Page through everything at ~1 req/s | Any 429/403/499, after how many |
| 10 | Use the problem-page timer, reload, check Network + Application → Local Storage | Any timer saved on the server? |

## Sources

Live probes (anonymous, 2026-12-06): `POST https://leetcode.com/graphql` (validation errors used to confirm types, args and fields); `GET https://leetcode.com/api/submissions/`; `POST https://neetcode.io/api/callableFunctionHttp`.

Bundles (read as text, never run): `https://neetcode.io/main.0fcee2055e481458.js` and its lazy chunks (`runtime.9874a6c2c1479bcc.js` map; `1441.6263f276cfe45611.js` activity page, `1692.79d775db0b84b32e.js` problem page). LeetCode's own bundles were not fetched: its HTML is behind a Cloudflare challenge.

Open-source clients (pinned commits):

- JacobLinCool/LeetCode-Query: [leetcode.ts](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/leetcode.ts), [submissions.graphql](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/graphql/submissions.graphql), [submission-detail.graphql](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/graphql/submission-detail.graphql), [user-progress-questions.graphql](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/graphql/leetcode-cn/user-progress-questions.graphql), [credential.ts](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/credential.ts), [mutex.ts](https://github.com/JacobLinCool/LeetCode-Query/blob/a25426549047d989e35e2b3da566863ef9ced3e8/src/mutex.ts)
- NeverMendel/leetcode-export: [leetcode.py](https://github.com/NeverMendel/leetcode-export/blob/000df7a51863be605b368642e120a3534f4bdee5/leetcode_export/leetcode.py), [leetcode_rest.py](https://github.com/NeverMendel/leetcode-export/blob/000df7a51863be605b368642e120a3534f4bdee5/leetcode_export/leetcode_rest.py)
- raphaelheinz/LeetHub-3.0: [manifest.json](https://github.com/raphaelheinz/LeetHub-3.0/blob/5a98f8f41c8e7248304fcd6da1f8f1ab67dccc58/manifest.json), [src/js/leetcode.js](https://github.com/raphaelheinz/LeetHub-3.0/blob/5a98f8f41c8e7248304fcd6da1f8f1ab67dccc58/src/js/leetcode.js)
- skygragon/leetcode-cli: [lib/plugins/leetcode.js](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/plugins/leetcode.js), [lib/helper.js](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/helper.js), [lib/config.js](https://github.com/skygragon/leetcode-cli/blob/5245886992ceb64bfb322256b2bdc24184b36d76/lib/config.js)
- clearloop/leetcode-cli: [src/plugins/leetcode.rs](https://github.com/clearloop/leetcode-cli/blob/edebd45fcbfcc3bf0177a9cf10c43ee6f4587518/src/plugins/leetcode.rs)
- alfaarghya/alfa-leetcode-api: [recentAcSubmit.ts](https://github.com/alfaarghya/alfa-leetcode-api/blob/783321143eb21b847a9b0119a37920f04ba3324a/src/GQLQueries/recentAcSubmit.ts) (public, 20-row lists only)

This repo: `extension/src/page/content.ts`, `extension/src/detector/submissions.ts`, `docs/extension.md`, `scripts/build-problem-table.ts`.
