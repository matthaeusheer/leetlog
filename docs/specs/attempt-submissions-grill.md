# Attempt submissions: grill

Asked for: write back more from LeetCode than the form, above all the code submitted, so an Agent can pinpoint where the user struggles. Not visible in the Extension. Attempts need a second stage: the Problem first, then the Attempt (date, metadata, reflection, code), and it has to look good. Several submissions on one day must work. Touches the Extension and every place that shows Attempts.

Panel: **PM** (value, scope), **UX** (flows, states, a11y, `docs/ui-rules.md`), **Architect** (seams, data, security, ADRs). Run autonomously: the panel decided; the owner was not asked.

## Facts looked up

| Fact | Source |
| --- | --- |
| LeetCode submit `POST /problems/<slug>/submit/` sends `{lang, question_id, typed_code}`; the detector already reads this call. | LeetCode web app, `extension/src/detector/submissions.ts` |
| LeetCode check `GET /submissions/detail/<id>/check/` (`state: SUCCESS`) carries `status_msg`, `lang`, `status_runtime` ("4 ms"), `memory` (bytes), `runtime_percentile`, `memory_percentile`, `total_correct`, `total_testcases`, `last_testcase`, `expected_output`, `code_output`, `full_compile_error`, `full_runtime_error`, `task_finish_time` (ms). | LeetCode web app |
| NeetCode submit `POST /api/executeCodeFunctionHttp` sends `{data: {problemId, rawCode, lang}}`; the answer's `data.status.description` is the verdict. | NeetCode's app bundle |
| The Extension's grill (decision 19) ruled "Nothing of the user's code" leaves the browser; "uploading code" was out of scope. | `docs/specs/browser-extension-grill.md` |
| The problem sheet is `32rem` wide; its Attempts are a flat list, edited in the grid (from `sm`) or the Log sheet (phones). | `src/features/tracker/problem-sheet.tsx`, `src/styles/tokens.css` |
| Links to a Problem use `/tracker?problem=<id>` (Dashboard Recent, Due, the Extension's "Open in Tracker"). | Repo |

## Round 1: scope

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | What is written back? | The code, and whatever tells where it went wrong. | — | Per judged submit: code, language, verdict, tests passed/total, runtime, memory, both percentiles, the failing test (input, output, expected), the compile or runtime error, the time. | As Architect: one **Submission** per judged submit. |
| 2 | Failed submits too? | Yes: the Wrong Answers are where the issues are. | — | Same calls, different verdict. | Every judged submit: Accepted and failed. Run code never. |
| 3 | Visible in the Extension? | No (the owner's words). | Nothing new in the Log panel. | The background worker attaches them; the panel does not know. | Invisible in the Extension. |
| 4 | Opt-out? | The owner asked for it; one user today. | A toggle nobody asked for. | Documented in "What leaves the browser" and ADR 0021. | No toggle. ⟲ revisit before a store listing. |
| 5 | Old submissions (LeetCode history)? | Nice, but a separate import. | — | Another API, paging, rate limits. | Out of scope. |

## Round 2: model

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 6 | Several submits on one day? | One sitting = one Attempt (as Extension decision 6). | The Attempt lists its Submissions newest on top. | Submissions belong to an Attempt; the Extension buffers them per problem until Save. | One Attempt, many Submissions. |
| 7 | Submits after that day's Save? | Same sitting. | The panel stays closed (Extension decision 6). | The background remembers the saved Attempt's id for the day and appends to it at once. | Appended to that day's saved Attempt. |
| 8 | Submits on a later day without Save? | — | — | Stay buffered; go with the next Save for that problem. Browser closed: gone (session storage). | As Architect. |
| 9 | Two Attempts on one day (logged by hand)? | Rare, allowed today. | Both rows; each opens its own view. | Unchanged. | Unchanged. |
| 10 | Storage? | — | — | `submissions` table: client uuid, `attempt_id` (cascade), `submitted_at`, site, LeetCode id (unique per user: no duplicates on retry), verdict, language, code ≤ 64 KB, runtime ms, memory KB, percentiles, tests passed/total, failing input/output/expected and error ≤ 8 KB each. RLS: own rows, Attempt must be the user's. At most 50 per Attempt. | As Architect. |
| 11 | Code over 64 KB? | Never real. | — | Kept without code (`code` null). | As Architect. |
| 12 | Plan limits? | Submissions count nowhere. | — | No limit beyond 50 per Attempt. | As PM. |
| 13 | Export, deletion? | The user's data. | — | In the Account export; deleted with the Attempt, Problem or account. | As Architect. |

## Round 3: Attempt view

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 14 | Page or sheet? | Two stages, as the owner sketched. | Second stage of the same sheet: it widens and shows the Attempt; Back returns to the Problem. No page load, no lost context. | `?problem=<id>&attempt=<id>`, same `useUrlParam`. | **Attempt view**: the sheet's second stage. |
| 15 | Width? | Code needs room. | `sm` up: widens to a new `sheet-wide` token (60rem), animated; phones: full width already. | Token, no arbitrary value. | As UX. |
| 16 | What opens it? | The date (owner). | The whole Attempt row in the problem sheet (date first, chevron at the end); the date of a saved Attempt in the grid; Dashboard Recent. The Draft attempt's date stays a date picker. | Links get `&attempt=`. | As UX. |
| 17 | Editing? | — | The view is the editor (ui-rules: no detail page before the editor): date, minutes, Solved?, redo date and Reflection, saved like the problem sheet's fields; Delete attempt at the bottom. Phones open it instead of the Log sheet's edit form. | Same tracker store calls as the grid. | As UX. |
| 18 | Layout? | — | Header: Back (‹ Problem name), Open on LeetCode, Close. Title: the date. Fields row. Reflection. Submissions: a list at the left, newest on top (time, verdict in its colour, "41 / 62" or "4 ms"), the chosen one at the right: language, runtime and memory with "beats N%", the failing test or error, then the code with line numbers and Copy. Starts on the last Accepted, else the last. | — | As UX. |
| 19 | Phones? | — | Submissions as a scrolling row of chips above the code; code scrolls sideways. | — | As UX. |
| 20 | Loading? | — | Fields and Reflection at once (the Tracker has them); the Submissions area shows a skeleton, then fades in. | Loaded when the view opens, not with the Tracker (code is large). | As both. |
| 21 | No Submissions? | — | No Submissions section at all, no empty text. | — | As UX. |
| 22 | Load fails? | — | One line and Retry in the Submissions area. | — | As UX. |
| 23 | Esc? | — | Esc in the Attempt view goes back to the Problem; again closes. | Radix `onEscapeKeyDown`. | As UX. |
| 24 | Demo? | Show it off. | Read-only, as the rest. | The Demo user gets seeded Submissions. | As all. |
| 25 | Seed data? | Must look real. | — | The generator writes Submissions for Attempts on problems with a hand-written solution (Python): a Wrong Answer or TLE first on some, deterministic times. Demo user and seasoned personas. | As Architect. |

## Round 4: Agents

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 26 | How does an Agent read them? | The reason for all this. | — | `get_problem` lists each Attempt's Submissions without code (verdict, language, tests, runtime, time); new `get_attempt` returns one Attempt with every Submission and its code and failing test. | As Architect. |
| 27 | Agents write Submissions? | No: they come from the judge. | — | Read only. | Read only. |

## Out of scope

Diff between two Submissions (⟲ revisit: the clearest view of "what fixed it"), importing past LeetCode submissions, an opt-out toggle, showing code in the Extension, searching code, leetcode.cn.

## ADR

ADR 0021: the Extension sends the submitted code with the Attempt (supersedes Extension decision 19).
