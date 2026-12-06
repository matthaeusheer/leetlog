# Feedback: grill

Asked for: a Feedback button that opens a GitHub issue labelled `customer-feedback`. Placement open (bottom left over the account row, or last nav item under Library). A clean form, a short success confirmation, no wall of text. Open: kind (bug / feature request), screenshot by paste or drop.

Panel: **PM** (value, scope), **UX** (flows, states, a11y, `docs/ui-rules.md`), **Architect** (seams, data, security, ADRs). Run autonomously; the owner answered one question (which repo).

## Facts looked up

| Fact | Source |
| --- | --- |
| `matthaeusheer/leetlog` is public: every issue, and every image in it, is public. | GitHub |
| Owner's answer: file on the public `leetlog` repo, label `customer-feedback`; the form says it is public; no name or email. | Owner |
| Supabase Storage is off everywhere (local, CI, hosted); uploads live in Postgres. | ADR 0002, `supabase/config.toml` |
| A fine-grained token only reaches repos its resource owner owns; the bot is a collaborator on `leetlog`, so it needs a classic token (`public_repo`). | GitHub docs |
| Server Actions accept 1 MB bodies by default; `next.config.ts` does not raise it. | Next.js, `next.config.ts` |
| Nav items are pages with a `g` shortcut (`NAV_ITEMS`); the rail foot holds the account row, theme toggle and collapse. | `src/components/shell/nav*.ts(x)` |
| `pr-assets` branch: images for PR bodies, uploaded with git plumbing, never merged. | `scripts/pr-assets.sh` |

## Round 1: scope

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | Where does it go? | Where the owner triages: GitHub issues. | The form says it is public. | Public repo: no name, email or user id in the issue. | Public issue on `leetlog`, labels `customer-feedback` (+ kind). |
| 2 | Under which name? | — | — | A GitHub App (`leetlog-feedback[bot]`), installed on `leetlog` only with Issues + Contents. A classic bot token needs no setup but reaches every public repo the bot can. | GitHub App (owner's choice after the first demo). |
| 3 | Kind? | Bug vs. idea saves triage time. | Optional chips, nothing preselected: a hint, never a gate. | Labels `bug` / `enhancement`; Other adds none. | Bug · Idea · Other, optional. |
| 4 | Screenshot? | Yes: bugs are visual. One is enough. | Paste anywhere in the dialog, drop on it, or pick a file. Thumbnail with remove. | Shrunk in the browser (longest edge 1920 px, WebP; re-encode strips EXIF), ≤ 900 KB, magic bytes checked on the server. | One screenshot; paste, drop or pick. |
| 5 | Who can send? | Signed-in users. | Hidden where it cannot work. | Not in the Demo; hidden while the App's id or key is unset. | As Architect. |
| 6 | Abuse? | Beta is invite-only; still, it posts under our name. | A clear message at the limit. | 5 per user per rolling 24 h, enforced in the database (`feedback` table). `@` mentions neutralised so nobody gets pinged. | As Architect. |
| 7 | Out | Replies to the user, email, in-app status, feedback history, more than one screenshot. | — | — | Out of scope. |

## Round 2: placement and form

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 8 | Where is the button? | Findable without hunting. | Not a nav item (it is no page, has no `g` shortcut); not hidden in the account menu. A nav-styled "Feedback" at the rail's foot, directly above the account row, separate from the pages. Icon-only with tooltip on the narrow rail; in the phone drawer above the account. | Not in `NAV_ITEMS`. | As UX. |
| 9 | The form? | Smallest thing that works. | Dialog "Send feedback": kind chips, textarea (focused; placeholder by kind), screenshot row, then one gray line "This will create an anonymous GitHub issue." and **Send** (Cmd/Ctrl+Enter). No other text. | — | As UX. |
| 10 | Text limits? | — | Send disabled while empty. | 1–5000 characters after trim; title = first line, ≤ 70 characters. | As Architect. |
| 11 | Success? | Confirm it landed. | The dialog body becomes a check, "Thanks! We'll take a look.", a link "Issue #N on GitHub", Done. Next open: a fresh form. | Returns the issue URL. | As UX. |
| 12 | Failure? | — | Text and screenshot kept; one red line; Send retries. At the limit: "That's 5 today. Try again tomorrow." | GitHub down → error, nothing recorded. | As UX. |
| 13 | Closed with typed text? | — | Kept while the page is open (never lose typed work); cleared on success. | Component state. | As UX. |

## Round 3: build

| # | Question | PM | UX | Architect | Decision |
| --- | --- | --- | --- | --- | --- |
| 14 | Where do screenshots live? | — | — | Not Storage (off, ADR 0002); not our DB (a public URL would need a public route, and Test sits behind Vercel login). Committed to a `feedback-assets` branch with the same token (contents API), linked by commit-pinned raw URL. Never merged. | As Architect (ADR 0022). |
| 15 | What does the issue say? | Enough to reproduce. | — | Kind, text, screenshot, then a small table: page path (no query), environment, browser and OS. Footer "Sent with the LeetLog feedback form". | As Architect. |
| 16 | Data kept? | — | — | `feedback(id, user_id → auth.users on delete cascade, issue_number, created_at)`; no user grants; written by the server (service role). The text lives only on GitHub. | As Architect. |
| 17 | Account deletion? | Issues stay (anonymous). | — | Rows cascade. | As Architect. |
| 18 | Seams? | — | — | Pure `buildFeedbackIssue` (title, body, labels) and `checkFeedback`; GitHub client with injected `fetch`; DB limit in the database tests; UI by Playwright. | As Architect. |
| 19 | Tickets? | Two vertical slices. | — | 1: server (table, limit, GitHub client, action, docs). 2: button and dialog, blocked by 1. | As PM. |
