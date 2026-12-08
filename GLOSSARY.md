# LeetLog

A personal log for LeetCode practice: problems you attempt, and the templates and patterns that solve them.

## Practice

**Problem**:
A single LeetCode problem in the user's log, identified by its name or LeetCode number.
_Avoid_: Question, item, entry

**Attempt**:
One sitting at a Problem on a given date, with its time, outcome and reflection. A Problem has one or more Attempts; an Attempt has zero or more Submissions.
_Avoid_: Try, log entry (a Submission is one judged submit within it)

**Submission**:
One judged submit of code on LeetCode or NeetCode during an Attempt: the code, its language, the verdict (Accepted, Wrong Answer, Time Limit Exceeded …), tests passed, runtime and memory, and the failing test or error. Run code is not one. Recorded by the Extension when the Attempt is saved, and appended while the same day goes on. Read in the Attempt view and by Agents; never typed in by hand.
_Avoid_: Solution, run, code snapshot

**Attempt view**:
The second stage of a Problem's sheet: one Attempt, wider, with its date, minutes, Solved?, redo date, Reflection and Submissions (a list, and the chosen one's code). Opened by the Attempt's date (problem sheet, Tracker grid, Dashboard Recent); Back returns to the Problem. It is where an Attempt is edited.
_Avoid_: Attempt page, attempt detail, attempt modal

**Draft attempt**:
An Attempt being logged that is not saved yet: the highlighted row in the Tracker with today's date. The first value entered, or Done, makes it an Attempt; Esc or leaving it untouched forgets it, together with its Problem when that is new too. At most one at a time, and it counts nowhere. An Attempt whose saving failed is not a draft any more but keeps its values in the Tracker, marked as not saved, until it is saved or deleted.
_Avoid_: Empty attempt, placeholder, unsaved row

**Redo date**:
When a Problem is due again: its latest Attempt's redo date (`attempts.redo_on`), while a Draft attempt is logged the draft's. Due on and after that day until a newer Attempt is logged. The Dashboard's Redo lists every Problem's redo date, due ones highlighted as in the Tracker; the Tracker table shows and edits it once per Problem.
_Avoid_: Review date, reminder

**Sample Problem**:
The Problem ("My First Problem", or "First Sample Problem" before the rename) that accounts created before 2026-11-26 got at sign-up. They keep it until they delete it; new sign-ups get none.
_Avoid_: Starter problem, tutorial problem, onboarding problem

**Get-started banner**:
The orange-tinted strip above an empty Dashboard while the user has no Problem: "Welcome to LeetLog!", then "Create your first log", "Import from LeetCode / NeetCode", "Write a template", "Add a pattern". "Create your first log" is spotlit on every visit; the Import action opens the Import page, each other action starts a Spotlight toward its page. Never in the Demo.
_Avoid_: Welcome card, onboarding

**Spotlight**:
The landing lamp's warm, drifting, breathing glow round one control for a few seconds (outside a solid button, just inside a nav item), the rest of the page dimmed for the first two seconds, pointing at the next step toward the first Problem: "Create your first log" on every visit to the empty Dashboard, the nav item a Get-started banner action names, then that page's create button ("Log attempt" on every Tracker visit while the user has no Problem). Then once, the moment the first Problem is saved: the Dashboard nav item. Stops at once when its control is used. Otherwise ends when the user has a Problem. Never in the Demo.
_Avoid_: First-run hint (old name), tour, coach mark, beam

**Import**:
Bringing a user's past LeetCode and NeetCode history into LeetLog: the Extension reads it, the Import page shows what is new, and the chosen Problems, Attempts (one per Problem and day, Solved? Imported or No, no minutes, no redo date) and Submissions are saved. A day already in LeetLog keeps the user's own Attempt and only gains its missing Submissions. Past the Problem limit; running it again brings in only what's new. Started from the Get-started banner, the Import Annotation or Settings → Import.
_Avoid_: Sync, migration, backfill

**Imported** (Solved?):
The gray Solved? an Import gives a day with an Accepted Submission: solved on the site, with hints or a solution unknown. On the Dashboard it counts as solved with help ("With help or imported", the faded color). Not offered when logging. The user may change it in the Tracker.

**Annotation**:
A small, dismissible one-off offer card at the bottom right of a page, out of the way and never taking focus: an action, "Maybe later" (gone for the rest of the day), "Don't show again", and a link to where it is laid out in full. The choice is saved for every device. At most one at a time; never in the Demo. The first: the Import offer on the Dashboard for users with Problems who never imported.
_Avoid_: Popup, toast, coach mark, banner

**Heatmap**:
The dashboard's activity grid: one square per day of a chosen calendar year, grouped in a block per month, coloured by how many Attempts happened that day. Month names are centred over their block, and the header holds only the year dropdown (no statistics: those live on the progress card). Hovering a day lists the Problems attempted (up to 5, then "...").
_Avoid_: Contribution graph, calendar

**Solve time**:
The minutes of an Attempt, unless its outcome is No (giving up is not a solve). A blank outcome counts, and so does With solutions (it is a solve with help, as everywhere else). 0 minutes means no time was entered.
_Avoid_: Duration, attempt time

**Solve time trend**:
The dashboard's chart under Recent: one line per difficulty of the median Solve time in two-week buckets over the last 14 weeks, the last bucket ending today, on a lighter band from the 10th to the 90th percentile. Lines only, no markers. A bucket without a solve is bridged: the line joins the solves on either side, unbroken; a difficulty solved in one bucket only is a dot. Its only text is the caption "Median solve time", months and minutes.
_Avoid_: Median chart, speed graph

**Active day**:
A day with at least one Attempt.

**Streak**:
A run of consecutive Active days. The current streak ends today, or yesterday while today has no Attempt yet (it stays alive until midnight); the max streak is the longest run. The progress card shows them; the Heatmap does not repeat them.

**Default knowledge**:
The one Template ("Hash Map", with a code example) and one Pattern ("Trade space for time with a hash map") every new user gets at sign-up, linked to each other, so Templates and Patterns never open blank. They are copies of the Library's two default items (one source, `content/library/`), made by the same function as an Adoption and logged as default Adoptions that the pace limit does not count. Created once by the sign-up trigger: never recreated after deletion, and existing users were not backfilled. Personas have these two plus, for the seasoned ones, extra Templates and Patterns from the seed generator's catalog; Newton New and Emil Empty have exactly these two. The Demo user has the largest library.
_Avoid_: Starter template, starter pattern, onboarding content

## Plans

**Plan**:
What a user pays for: Free, Pro or Lifetime.
_Avoid_: Tier, subscription (Lifetime is not a subscription)

**Free**:
The Plan without payment, limited to 20 Problems. Attempts, templates and patterns are not limited.

**Pro**:
The monthly paid Plan with no Problem limit.

**Lifetime**:
A one-time payment that gives Pro forever. Buying Lifetime ends any running Pro subscription at once, without refunding the remaining time.

**Problem limit**:
The most Problems a Plan allows. Only Free has one. It only stops new Problems from being created; it never hides or deletes existing ones.
_Avoid_: Item limit, quota

**Lapse**:
A Pro subscription ending, whether cancelled or after payment finally failed, which returns the user to Free. A lapsed user over the Problem limit keeps all their data and can still add Attempts, but cannot add Problems until at or under the limit or upgraded.
_Avoid_: Downgrade, expire

**Refund window**:
The 14 days after a first purchase (first Pro payment or Lifetime) in which a user can ask for their money back. There is no trial; Free serves that purpose.

**Price feedback**:
What a visitor or user says they would pay for Pro or Lifetime instead of the listed price, sent from below the pricing cards. Anonymous: it records the Plan, the price, an optional note and whether the sender was a visitor or on which Plan.
_Avoid_: Survey, review, price complaint

## Demo

**Demo**:
A read-only visit to the real app, started with "Try the demo", showing the Demo user's log instead of the visitor's own. It needs no account and cannot change any data. Switched on and off with `DEMO_ENABLED`. It ends when the visitor exits, logs in by any route, or logs out. Merely entering an auth page (login, sign-up, OAuth callback) also ends it, and the demo's "Create account" buttons leave through `/demo/exit?to=signup`. A real session always wins over the `ll_demo` cookie.
_Avoid_: Sandbox, preview, trial (there is no trial; Free serves that purpose)

**Demo user**:
The seeded account the server reads as during a Demo, marked `profiles.is_demo`, on the Lifetime Plan, reset nightly to a believable log with dates relative to today: a data-minded product manager's months of practice (an active phase about four months back, a quiet stretch, a recent streak, a few Problems still unsolved, only two redo dates, some of their own non-LeetCode Problems), produced by a seeded deterministic generator. Visitors never hold its session; only the server does.
_Avoid_: Guest, anonymous user, demo account

## Settings

**Settings**:
The page where a user changes how LeetLog looks and reads for them: Avatar, Display Name, Progress Goal, theme. Install App steps at the bottom, then Connect an Agent (the MCP server's address and steps per client; only where Agents can connect, never in the Demo). Separate from the Account page, which holds billing, data export and deletion.
_Avoid_: Preferences, profile page

**Progress Goal**:
The set of problems the dashboard's solved count is measured against: NeetCode 150, your logged Problems, or all LeetCode problems. The dashboard always names the goal it is using. Choosing an option on Settings saves it at once.
_Avoid_: Denominator, scope, target

**Display Name**:
The name shown in the user menu. 2 to 30 characters; ends trimmed, runs of whitespace collapsed to one space, the typed case kept; inner spaces and any alphabet are fine ("Peter Pan"). Not unique: it is a label, never an identifier. Defaults to the part of the email before the `@`, lowercased and URL-safe. Stored in `profiles.username` (the column kept its name). See ADR 0010.
_Avoid_: Username, handle, nickname

**Avatar**:
A user's picture, shown in the user menu. Their own upload, else the picture their sign-in provider gave, else a generated one (a gradient with their Display Name's initial, coloured from their stable user id so a rename does not change it). An upload may be up to 5 MB; it is shrunk to a small square before it is stored.
_Avoid_: Profile picture, photo

## Feedback

**Feedback**:
What a user sends from the Feedback button at the foot of the nav: optionally a kind (Bug, Idea, Other), a text and at most one screenshot. Filed as a public GitHub issue on `matthaeusheer/leetlog` by the LeetLog Feedback GitHub App (`leetlog-feedback[bot]`), labelled `customer-feedback`, without the user's name or email. At most 5 per user in 24 hours. Never in the Demo. See ADR 0022.
_Avoid_: Support ticket, bug report (a Bug is one kind), contact form

## Improvement loop

**Improvement proposal**:
A PR from the daily agent run with one small improvement to LeetLog, implemented, tested and shown with screenshots, labelled `improvement-proposal`. At most one is open; the owner merges, revises or rejects it. See ADR 0025.
_Avoid_: Suggestion, daily PR, feature request (that is Feedback from a user)

**Owner feedback**:
The owner's verdict on an Improvement proposal (accepted, revised, rejected) with their words, given through `/improvement-feedback` or on the PR. Recorded in the Improvement log. Not Feedback, which comes from users.
_Avoid_: Review (a GitHub review is one way to give it), Feedback (the user's)

**Lesson**:
A short rule distilled from Owner feedback, in `docs/improvements/lessons.md`, followed by every later proposal and every UI or feature change.
_Avoid_: Preference, guideline

## Library

**Library**:
The curated, opt-in catalog of important Templates and Patterns that a user may Adopt into their own knowledge. First-party content, read-only to users, available on every Plan. Never added by default except the one Hash Map Template and Pattern every new user gets.
_Avoid_: Marketplace, store, gallery, import

**Library item**:
One reusable idea in the Library (a Template-shaped or Pattern-shaped entry) with a version and the LeetCode problems it relates to. Not a graph node.
_Avoid_: Library template, preset

**Adoption**:
Copying a Library item into the user's own Templates or Patterns. The copy is the user's, editable and deletable, and remembers its source and version. A newer library version is only shown, never applied.
_Avoid_: Import, install, subscribe, sync

**Unlock**:
The condition for Adopting an item, and for reading its body: the user has logged an Attempt on a Problem related to it (matched by LeetCode number), or has written a recall answer from memory (at least 20 characters and 3 words, no grading). Until then the Library shows an item's title and one-line summary only.
_Avoid_: Gate, paywall

**Recall answer**:
What the user writes from memory to Unlock an item: "when would you use this?". Kept with the Adoption it led to.
_Avoid_: Quiz, test

**Pace limit**:
At most 3 Adoptions in any rolling 7 days, on every Plan. The default Hash Map copies do not count. Enforced in the database, serialised per user.
_Avoid_: Quota, cap

**Untouched**:
A copy from the Library whose owner has not changed it yet (text, Topic or code examples). Marked "Library original" on its card and in its Editor header, until the first change.
_Avoid_: Unedited, pristine

**Why note**:
The short required reason a user gives when Adopting an item, stored on the copy.
_Avoid_: Comment, caption

## Knowledge pages

**Topic**:
One of the user's categories (the 19 NeetCode topics at sign-up, then their own), in a fixed order with a color. The single vocabulary of the app: the Topic badge on a Problem, template or pattern, the Topic filter and the sections on the Templates and Patterns pages all come from the same list. A pattern's free-text `section` is no longer shown.
_Avoid_: Category, tag, section (a section is the page layout for one Topic)

**Topic section**:
The block on the Templates, Patterns and Library pages holding the items of one Topic: header with the Topic's name only (no count, no color dot), collapsible; Collapse all / Expand all in the Filter bar toggles every section, remembered per page. An item with several Topics appears in each of their sections, so every badge has a section; items without a Topic are in a last "No topic" section.

**Overview**:
The Templates or Patterns page: every item as a card, in Topic sections. It is where items are read; there is no separate page for a single Template or Pattern.
_Avoid_: Detail page, template page

**Editor**:
The sheet over the Overview in which one Template or Pattern is changed, opened by its name. A new item is a draft there until it is saved. In the Demo it opens read-only.
_Avoid_: Edit mode, edit page

**Suggested link**:
An item LeetLog proposes to link to the one being edited (a Topic, Template, Pattern or Problem), ranked by how well their content and links match. Shown as a dashed chip and on top of the picker; linked only on a click.
_Avoid_: Recommendation, auto-link, AI match

**Topic picker**:
The control left of the title in an Editor that sets the item's Topics (one for a Template, several for a Pattern). Offers all of the user's Topics.

**Card links**:
The Templates, Patterns, Problems and Topics an item is linked to, shown on its card: one row per kind, the first few and then "+N". A Pattern's Topics are its badges instead.
_Avoid_: Backlinks, linked-to summary

**Page header**:
The title row and Filter bar at the top of a list page (Tracker, Templates, Patterns, Graph). One design at the same position on all four, so nothing moves when switching between them.

**Page search**:
The fuzzy search field of a list page (Tracker, Templates, Patterns, Graph), focused with Cmd/Ctrl+K. Styled unmistakably as a search field: bordered, search icon, "Search <noun>..." placeholder and the shortcut badge at its right; the Filter button beside it is a separate bordered control. It filters what the page already has in the browser. There is no global search. On the Tracker it has the focus when the page opens (not on touch devices, nor when the link points at a Problem) and finds name, LeetCode number, Topic and Difficulty.
_Avoid_: Global search, command palette

**Filter bar**:
The row under a list page's title: Page search, then "Field is value" pills (the Topic filter everywhere, Kind on the Graph, more on the Tracker), a Filter menu to add one, Clear and an "N of M" count. One design, used by all four list pages. The Tracker's also shows its Sort order when that is not the default. Templates, Patterns and Library add Collapse all / Expand all right of Filter, the Graph Reset view.

**Sort order**:
The order of the Problems in the Tracker. The default is newest first: the Problem with the latest Attempt on top.

## Extension

**Extension**:
LeetLog's browser add-on for Chrome and Brave, named leetlog.dev, that logs Attempts from LeetCode and NeetCode problem pages. Signed in whenever the browser is logged in to LeetLog. Each LeetLog site builds its own copy; off Production it is named `leetlog.dev (<host>)`.
_Avoid_: Plugin, add-on, app

**Log panel**:
The Extension's attempt form: a card at the top right of a problem page after an Accepted submission, or the Extension's toolbar popup. One at a time: the popup opening closes the card, typed text carries over. Filled in as far as the page tells (Problem, Topic, Difficulty, date, minutes, Solved?), Reflection left empty; nothing is saved until Save.
_Avoid_: Popup (only the toolbar variant is one), sidebar, overlay

**Accepted submission**:
A Submission LeetCode or NeetCode judged Accepted. Running the sample tests is not one.
_Avoid_: Solve, pass, success

**Active time**:
How long a problem's page was visible in the browser since it was first opened there, counted by the Extension and offered as the Log panel's minutes. Starts again after the Attempt is saved.
_Avoid_: Timer, duration

## Agents

**Agent**:
An AI assistant (Claude in the app, Claude Code) that reads and changes a user's log through the MCP server, acting as that user with the same rules: their rows only, the Problem limit, never the Demo. See ADR 0019.
_Avoid_: Bot, integration, AI

**MCP server**:
LeetLog's endpoint for Agents (`/api/mcp`): tools to search, read, create, change, link and delete Problems, Attempts, Templates, Patterns and their links, plus Suggested links and Gaps. Submissions read only. No Library, Settings or billing.
_Avoid_: API (there is no general API)

**Connection**:
A user's permission for one Agent client, given once on the consent page ("Allow") and listed under Connected agents on the Account page until revoked. Revoking stops the Agent at its next request.
_Avoid_: Grant, token, integration

**Gap**:
Something the user has not connected yet, found for an Agent: a Problem with Attempts but no Template or Pattern linked, a Template without a Problem, a Pattern without any link.
_Avoid_: Orphan, missing link

## Goal

**Goal** (page):
Assessment users only: their Interview goal on top, the Assessment below. Not in the Demo.
_Avoid_: Skills (the old page name), Insights (the owner's dashboards)

**Interview goal**:
What the user practises for, in their own words, often with a date ("By the end of January, ready for a Google-level interview"). Edited in place on the Goal page; each Assessment plans for the goal it was made with.
_Avoid_: Target, objective

**Investment & Solve Time**:
The Dashboard card with Investment and Speed side by side, one row per Topic. One range (3, 6, 12 months or All time) drives both. For everyone, the Demo included.
_Avoid_: Skills, analytics, stats

**Investment**:
How a user's Attempts in a range spread over their Topics, week by week: each Topic's Attempts that week, drawn as one lane per Topic on one shared scale. Counts, not shares: a quiet week stays small. A flat lane is a Topic not touched.
_Avoid_: Effort, activity (the Heatmap counts activity), focus

**Speed**:
The median Solve time per Topic and difficulty, in the range and over the latest 10 solves, compared with the user's own median for that difficulty.
_Avoid_: Performance, pace (the Library's Pace limit)

**Assessment**:
A written judgment of a user's log by Claude on the owner's VM: a summary (the road to the Interview goal: what ready means, where the user is now, problems and hours to go), each Topic's standing (Strong, Solid, Weak, Untouched), up to three Focus Topics, Next problems, and what changed since the previous one. Made only on request (Update), kept per user; the newest is shown. Only for Assessment users, never in the Demo. See ADR 0023.
_Avoid_: Report, review, AI insights, analysis

**Assessment user**:
A user whose email is on the owner's allowlist on the VM. Only they see the Assessment and may request one.
_Avoid_: Beta user, admin, AI user

**Focus Topic**:
A Topic the Assessment says to invest in next, with why.
_Avoid_: Weak topic (Weak is a standing), recommendation

**Next problem**:
A LeetCode problem the Assessment proposes to do next, with why. Always a real LeetCode number; usually from NeetCode 150 and not yet logged.
_Avoid_: Recommendation, suggestion (a Suggested link is something else)

## Deployment

**Test environment**:
The deployed copy of `main` at `test.leetlog.dev`, with its own Supabase project, Stripe test mode and the dev sign-in form. Updated by every merge to `main`; protected by Vercel Authentication. Nothing a real user owns lives there.
_Avoid_: Staging, preview (a preview is a branch's automatic deployment, not this)

**Production**:
The live site at `leetlog.dev` and its own Supabase project, with real users and Stripe live mode. Changes only when a Release is published.
_Avoid_: Prod, live

**Release**:
A published GitHub release tagged `v*`. Publishing one deploys its tag to Production; nothing else does. Rolling back means Vercel's instant rollback, and the fix ships as the next Release.
_Avoid_: Version, launch, deploy (a Release is what triggers a deploy)

**Installed app**:
LeetLog added to a phone's home screen or a computer's app list from the browser (Install app, Add to Home Screen), opening in its own window. One per environment: the Test environment installs as **LeetLog Test** with a red tile, Production as **LeetLog**, side by side.
_Avoid_: PWA (a technique, not a thing users have), native app, app store app

**Persona**:
A seeded sign-in with a fixed id and email (`*@leetlog.test`), one per Plan state, with a believable log from a deterministic generator. Re-created by the deploy on Test (dev password) and Production (its own password); their Plan is set on the profile with no Stripe objects. Personas and the Demo user are left out of the nightly export. They are kept in one list (`src/lib/dev-personas.ts`) that the seed tests keep in sync, and are exempt from `ALLOWED_EMAILS`, so they still sign in where it is set. Locally the dev login signs in as one. Where an admin (`ADMIN_EMAILS`) is signed in, the Account page's persona switcher ("View as persona") signs in as one with the environment's `PERSONA_PASSWORD`, replacing the admin's session; going back means logging out and in with Google.
_Avoid_: Test user, test account, fixture, dummy account, fake user, impersonation

## Insights

**Insights**:
What the owner reads about how LeetLog is doing, on four dashboards: the **Users dashboard** (who uses LeetLog and how), the **Business dashboard** (Sign-ups, Logins, Customers, Revenue) and the **Technical dashboard** (availability, performance, App errors, database health), these three with the environment as a choice, and the **Code Insights dashboard** (how the code is delivered).
_Avoid_: Analytics (suggests tracking visitors), metrics (too narrow), reports

**Code Insights dashboard**:
How LeetLog's code reaches users: the four DORA metrics (Deployment Frequency, Lead Time for Changes, Change Failure Rate, Failed Deployment Recovery Time), then PRs, PR size, PR cycle time, open PRs, Lines of code and the main pipeline. Read over the last 30 days.
_Avoid_: Engineering metrics, dev stats, velocity

**Production deployment**:
One attempt to deploy a Release to Production. It succeeds or fails; several attempts at one Release are several Production deployments.
_Avoid_: Deploy (also used for Test), release (a Release is what triggers it)

**Failed deployment**:
A Production deployment that failed, or a successful one that an Incident is attributed to. It is recovered when Production is good again: the next successful Production deployment, or the Incident's close.
_Avoid_: Broken release, outage

**Incident**:
Something broken in Production that users could notice, recorded as a GitHub issue labelled `incident`. It is attributed to the latest successful Production deployment before it was opened.
_Avoid_: Bug (most bugs are not incidents), outage

**Lead time**:
How long a change takes from its first commit to the first successful Production deployment that contains it. Measured per merged PR.
_Avoid_: Cycle time (that is PR opened to merged), delivery time

**Lines of code**:
Lines of text we write and maintain on `main`, by Code area (App, Tests, Database, Extension, Ops & Scripts, Docs). Library content, lockfiles, generated files and binaries are not code.
_Avoid_: LOC count of everything, codebase size

**Seeded account**:
A Persona or the Demo user: an account the deploy creates, not a person. Business numbers leave them out.
_Avoid_: Test account, fake user

**Sign-up**:
A new account: its first successful sign-in.
_Avoid_: Registration, new user

**Login**:
A successful sign-in by any route (Google, the dev sign-in form, "View as persona"). Entering the Demo is not a Login. Counted per sign-in, not per person.
_Avoid_: Session, visit

**Customer**:
A user, other than a Seeded account, whose Plan is Pro or Lifetime right now. A Lapsed user is no longer a Customer.
_Avoid_: Paying user, subscriber (Lifetime is not a subscription), client

**Payment**:
Money received from a user through Stripe: a first Pro payment, a Pro renewal, or a Lifetime purchase. Recorded once, in the currency it was paid in.
_Avoid_: Charge, transaction, invoice

**Revenue**:
The sum of Payments in a period. Refunds are not subtracted yet.
_Avoid_: Income, sales, MRR (not shown)

**App error**:
A failure LeetLog reports about itself: a server error, an error boundary in the browser, or a failed webhook, with where it happened but never who it happened to.
_Avoid_: Exception, crash, bug

**Users dashboard**:
The owner's view of people: how many are active, how they use LeetLog, the top users by name and email, and who needs attention (not activated, Slipping away, Near the Problem limit). Seeded accounts left out unless chosen.
_Avoid_: User analytics, CRM

**Usage day**:
A day, in the user's timezone, on which they used LeetLog: an Attempt dated that day, a new Problem, or Minutes in app. Wider than an Active day, which needs an Attempt.
_Avoid_: Active day (the Streak's), session day

**Minutes in app**:
Minutes a user had LeetLog open, visible and in use: one per minute with input, counted by the app's heartbeat. Recorded from the Users dashboard's release on.
_Avoid_: Active time (the Extension's), session length, screen time

**Visit**:
A return to LeetLog after more than 30 minutes away. Long sessions make Logins rare; Visits say how often someone comes back.
_Avoid_: Login, session

**Activated**:
A user with at least one Attempt. Sign-ups that never log one did not get started.
_Avoid_: Onboarded, converted

**Slipping away**:
A user with at least 3 Usage days in the 30 days before the last 14, and none in the last 14.
_Avoid_: Churned (they may come back), inactive

**Site probe**:
The collector's anonymous request for the public sign-in page, every 10 minutes from the agent VM: no account, no cookies. Availability and Response Time come from it.
_Avoid_: Login probe, health check, ping
