# LeetLog design system

The source of truth for how LeetLog looks. Tokens live in [`src/styles/tokens.css`](../src/styles/tokens.css); primitives in [`src/components/ui/`](../src/components/ui). Views are built only from these.

References: **Vercel Geist** (type, gray scale, hairline borders), **Linear** (density, keyboard-first, quiet chrome), **Radix Colors** (12-step scale semantics), **GitHub** (contribution graph).

## Principles
- Quiet chrome, dense content. The data is the interface.
- Keyboard-first: every view is reachable with `g` + key, every list page (Tracker, Templates, Patterns, Graph) has its own search, focused with `⌘K` / `Ctrl+K`.
- One accent, used only for focus, selection and links. Color otherwise carries meaning (status, topic), never decoration.

## Type
Geist Sans and Geist Mono (`geist` package), Latin first (`src/app/_fonts`):

| Face | Characters | Loads |
|---|---|---|
| Sans / mono subset | `LATIN_RANGE`: Latin, arrows, math, technical (→ ↵ √ ≥) | sans preloaded; mono when used |
| Full Geist | `FULL_RANGE`: the blocks where Geist has more (Cyrillic, Vietnamese, box drawing …) | only when such a character shows |

- Subsets: `pnpm fonts:subset` (fonttools via `uvx`), committed. Change the range in `ranges.ts`, copy it to `fonts.ts`, rerun.
- No Geist glyph: ⌘ ⋮, emoji, CJK → system font.

| Token | Size | Use |
|---|---|---|
| `text-12` | 12px | Labels (medium weight), chips, captions |
| `text-13` | 13px | Table cells, dense lists, code |
| `text-14` | 14px | UI text (default body) |
| `text-15` | 15px | User menu name and items, settings option labels |
| `text-16` | 16px | Section titles |
| `text-20` | 20px | Page titles |
| `text-24` | 24px | Stat values |
| `text-32` | 32px | Hero numbers (difficulty ring centre) |

`text-48` / `text-64` exist for the marketing surface only (see below).

- Numbers use `tabular-nums`. Headings use `tracking-tight`. All labels are sentence case.

## Color
One 12-step **gray** scale (`gray-1` … `gray-12`), Radix semantics. The scale the roles below alias:

| Step | Use |
|---|---|
| 1 | App background |
| 2 | Subtle surface (nav, code blocks, sticky headers) |
| 3–5 | Element backgrounds: rest / hover / active |
| 4–8 | Borders: faint → stronger, default 6 |
| 9–10 | Placeholder, disabled, icons |
| 11 | Secondary text |
| 12 | Primary text |

**Roles** (ADR 0028): what a gray is for. Alias of a step: its color, in light and dark. Each exists for its property only (`bg-fg-muted` generates nothing). CSS variable for SVG, canvas, inline styles.

| Utility | Variable | Step | Use |
|---|---|---|---|
| `text-fg` | `--fg` | 12 | Primary text |
| `text-fg-muted` | `--fg-muted` | 11 | Secondary text |
| `text-fg-subtle` | `--fg-subtle` | 10 | Tertiary text, icons (AA) |
| `text-fg-faint` | `--fg-faint` | 9 | Placeholder, disabled (below AA) |
| `text-fg-inverse` | `--fg-inverse` | 1 | Text on `bg-inverse` |
| `bg-canvas` | `--bg-canvas` | 1 | App background |
| `bg-surface` | `--bg-surface` | 2 | Subtle surface; row hover |
| `bg-element` | `--bg-element` | 3 | Element at rest; row press |
| `bg-element-hover` | `--bg-element-hover` | 4 | Element hover |
| `bg-element-active` | `--bg-element-active` | 5 | Element active |
| `bg-line` | `--bg-line` | 6 | Drawn separators (`h-px`) |
| `bg-inverse` | `--bg-inverse` | 12 | Inverse fill (primary button, tooltip) |
| `bg-inverse-hover` | `--bg-inverse-hover` | 11 | Its hover |
| `border-line-faint` | `--line-faint` | 4 | Faintest border |
| `border-line-subtle` | `--line-subtle` | 5 | Subtle border |
| `border-line` | `--line` | 6 | Default border |
| `border-line-strong` | `--line-strong` | 7 | Strong border, hover |
| `border-line-stronger` | `--line-stronger` | 8 | Strongest border |
| `border-line-inverse` | `--line-inverse` | 12 | Border on inverse |

- `line-*` also as `divide-`, `ring-`, `inset-ring-`, `outline-`.
- Raw grays (`*-gray-N`, `var(--gray-N)`): only on the allowlist in `src/styles/raw-gray.test.ts` (data viz, landing), each with a reason.

- **Accent** (blue): `accent` (solid), `accent-text`, `accent-subtle`. Focus rings, selection, links. Nothing else.
  - Tracker cells: one indicator for every cell, a 2px inset `accent` ring, on keyboard focus and while its picker or editor is open (`cellTriggerClass`, `cellRingClass`). Reflection: its open box covers the cell and is the one outline (1px `accent` ring, `rounded-control`; no field border, no cell ring). Never under Done/Retry: on their row the Reflection ends where they begin (`row-done`).
  - Dropdown cells (Topic, Difficulty, Solved?): a letter typed on the focused cell opens it with that letter searched; best match preselected (`y` + Enter = Yes). Plain focus opens nothing; `g` + key needs the focus off the cell.
- **Semantic states**: `danger`, `danger-subtle`, `warning` (overdue dates). Never used for data.
- Every color has a light value (`:root`) and a dark value (`.dark` on `<html>`).

- **Verdicts** (`lib/submissions.ts`, one map): Accepted green 150 · Wrong Answer, Runtime Error, Compile Error red 25 · Time, Memory, Output Limit Exceeded orange 50 · other neutral. As `text`: colored label, no background.

- **Highlight** (`highlight`, mellow yellow): the one row being logged in the Tracker (the Draft attempt), until Done; or the Attempt a `/tracker?highlight=<problemId>&attempt=<attemptId>` link points at (the Extension's Open in Tracker), until Esc, logging or leaving. Nothing else.

### Data tints (OKLCH)
Data color (topics, difficulty, status) is **one OKLCH hue angle**. Lightness and chroma are fixed per mode and per part (`--tint-bg-*`, `--tint-fg-*`, `--tint-solid-*`, `--tint-track-*` in `tokens.css`), so every tint has the same visual weight and contrast, and dark mode is designed rather than inverted. `null` is the neutral tint (chroma × 0). Components set the hue with `tintStyle(tint)` and use the `tint-chip`, `tint-text`, `tint-solid` and `tint-track` utilities; SVG and canvas use `tintColor(tint, part)` (`src/lib/tints.ts`).

**Topics sit on the wheel by family**, so related topics look related:

| Family | Topics (hue°) |
|---|---|
| Linear scans (warm) | Arrays & Hashing 25 · Two Pointers 40 · Sliding Window 55 · Stack 70 · Binary Search 95 |
| Pointers | Linked List 125 |
| Trees (greens) | Trees 150 · Tries 165 · Heap / Prio Queue 180 |
| Recursion (cyans) | Recursion 200 · Backtracking 215 |
| Graphs (blues) | Graphs 240 · Advanced Graphs 255 |
| Dynamic programming (indigo/violet) | 1-D DP 280 · 2-D DP 295 |
| Sort, then decide (purple/magenta) | Greedy 315 · Intervals 330 |
| Arithmetic (pink/rose) | Math & Geometry 350 · Bit Manipulation 5 |

Custom topics (Python, Complexity, …) are neutral until given a hue.

### Sequential: the activity heatmap
One orange hue, 5 steps (`--heat-0` … `--heat-4`): light → dark on the light surface, dark → bright on the dark one.

### Lines: the solve time trend
Under Recent (`SolveTimeChart`):
- One 2px line per difficulty, `line` tint (`--tint-line-*`: darker than `solid` on light, so a thin line keeps 3:1).
- Band behind it: `solid` tint, 10th to 90th percentile, 15 percent opacity.
- Lines only, no markers. Dots only for a difficulty with one solved bucket, and on the hovered bucket.
- Buckets without a solve: bridged at full weight, one unbroken line and band per difficulty.
- Y axis: up to 1.5 × the highest median (30 to 180 min); above is clipped.
- Text (`text-12`, `gray-10`): caption "Median solve time", months, minutes. Gridlines: `gray-3` hairlines.
- Legend: the difficulty words in the Recent rows; the hover box names each difficulty beside a short piece of its line.
- No data: no chart.

### Investment & Solve Time (Dashboard)
- **Investment** (`InvestmentChart`): ridgeline, one lane per Topic in Topic order; area `solid` tint at 30 percent, 1.5px `line` edge, monotone curve. Height = the Topic's Attempts that week (counts, not shares: a share makes 2 Attempts in a quiet week look like 20). One scale for all lanes: the busiest Topic-week fills a lane.
- Weeks without Attempts in a Topic: zero, never bridged. Weeks without any Attempt: no tooltip.
- Untouched Topic: flat `gray-6` baseline, name in `gray-9`. Months only on the axis; every other month below `sm` past six. No legend.
- **Speed** (`SpeedTable`): compact, median per Topic × difficulty. Cell vs the difficulty's own median: below 0.8 green, 1.25+ amber, 1.75+ red (`tint-chip`), else plain. Under 2 solves: plain. None: `–` in `gray-8`.
- Tooltips on data only (`useChartTooltip`; one shows at a time). Keyboard: one tab stop per chart, arrows move.
- From `lg`: chart left, Speed right in two column groups (range, Last 10) reusing the lane names. Below `lg`: Speed under the chart, one group, a switch picks it.
- All time: from the first Attempt's week; past 52 weeks, weeks merge into equal buckets (at most 52 points).

### How much color, where
Color is spent where it carries meaning, and only once per row:

| Data | Appearance | Example |
|---|---|---|
| Topic | `chip`: tinted pill | the one colored block in a tracker row |
| Difficulty | `text`: colored text, no background | Easy green 150 · Medium amber 80 · Hard red 25 |
| Solved? | `dot`: colored dot + neutral text | Yes green · With hints amber · With solutions orange 50 · No violet 300 |
| LeetCode number | mono, `fg-subtle`, before the name | `112  Path Sum` (`ProblemName`) |

## Scale
- App: root font size 110% (`data-surface="app"` on the app layout). Type, spacing, columns scale together, like browser zoom.
- Landing, login: 100%.
- Breakpoints: unchanged. Sizes in this doc: at 100%.

## Spacing
4px grid. Only steps **1, 2, 3, 4, 5, 6, 8, 10, 12, 16** exist (4–64px; 5 and 10 are for roomy menus); Tailwind's default scale is removed, so `p-5` generates nothing. Named layout sizes: `nav` (220px), `nav-collapsed` (56px), `popover` (256px), `avatar-lg` (80px), `chart` (144px, least height of a chart), `sheet` (512px), `sheet-wide` (960px, the Attempt view), `col-xs/sm/md/lg` (table columns). Tracker: `col-*` per column, `cell` (6px cell padding), `table-min` (their sum, checked by `columns.test.ts`; fits 1280px beside the nav), `reflection-max` (the reflection editor's height cap), `num-1…4` (LeetCode number gutter in `ch`).

## Radius
`rounded-chip` 4px · `rounded-control` 6px (inputs, buttons, the Tracker's Reflection editor box: a field, though a popover) · `rounded-card` 8px (cards, popovers, dialogs) · `rounded-full` only for the Attempt view's Submission chips on phones (and marketing pill buttons).

## Elevation
1px hairline borders on tables, sheets, cards and controls; none inside page headers or under section headings. One shadow, `shadow-popover`, used only for popovers, menus and dialogs. Cards have no shadow.

## Motion
120–150ms, `ease-out`, on opacity and transform only (`animate-fade-in`, `animate-pop-in`, `transition-colors duration-150`).

| Exception | What | Reduced motion |
|---|---|---|
| **Spotlight** (`Spotlight`, `spotlight-*`) | The hero lamp's light round the control, page dimmed ~2s; fixed canvas + dim layer, no layout change, no clicks, `aria-hidden` (details below) | Still `heat-3` ring while spotlit (box-shadow, keeps focus rings): 4px off, or 2px inset for `inside`; no dim |
| **Attempt view widening** (`problem-sheet.tsx`) | The problem sheet grows leftward from `sheet` to `sheet-wide` (max-width, 150ms `ease-out`, `transition-sheet-width`); the stage's content fades in | No width animation: it is wide at once |
| **Log attempt morph** (`log-attempt-button.tsx`, web) | Button → search field in place, 150ms `ease-out`: width grows leftward from its right edge (up to `sheet`, never over the title), colors cross-fade, icon stays, focus in the field; results drop under it at its width (see Log attempt results). Esc, empty blur or a pick morph it back; blur with text keeps it, results hidden | No width animation: field shows and goes at once |

| Log attempt results (web field, phone Log sheet) | What |
|---|---|
| Empty | Every problem from LeetCode #1 up; yours in place with their count; custom ones last. Phone sheet: Your problems (recent) above it |
| Paging | 40 rows, next 40 when scrolling or arrowing near the end (`useListWindow`) |
| Typed | Matches: Your problems, then LeetCode, then "Add … as a custom problem" |
| Enter | Web: the highlighted row (#1 on an empty list). Phone: best match, nothing while empty |

| Phone Log sheet form | What |
|---|---|
| Fields | Date, Minutes, Solved?, Redo, Reflection, then Templates and Patterns rows (`KindLinkRows touch`) |
| Link rows | Chips, "+" picker, Suggested chips (follow the reflection as typed); all 44px (`tap`); chips do not open their item |
| Saved Problem | Links saved at once, Links column follows |
| New Problem | Links held in the form, sent after its insert, also after a retry in the same page load (`useSheetLinks`; not kept over a reload, unlike the row) |
| Link fails | Toast naming the links; the attempt stays |
| Demo | Rows read-only |

| Spotlight part | What |
|---|---|
| Light | The hero lamp's, sized to the control (`spotlightLight`, `lib/spotlight.ts`) |
| Shape | Tight rim at the edge (`spotlight-rim`), halo spilling from it (`spotlight-halo`), faint wash outside |
| Movement | Drifting patches (lamp's `shimmer`, `lib/lamp-glow.ts`); brighter side wandering round |
| Texture | Lamp's paper grain (`lib/lamp-canvas.ts`). Dark: added as light (screen) |
| Drawing | One canvas redrawn per frame (an exception to opacity/transform only), field at 2px, rAF until done |
| Placement | `outside`: halo round the control, never over it, gone by 56px (primary buttons). `inside`: clipped to the control, fading inward (nav items, menu button) |
| Timing | In 0.7s; swells twice (1.1s, 3s: quick up, slow back, like the hero lamp under the pointer) over the lamp's breath; out 3.9–4.9s |
| End early | Gone at once, no fade, when its control is pressed or gets Enter / Space (`spotlightEndsOn`), or Log attempt opens by `/` |
| Dim | 40% black: the control's box casting a page-wide shadow, so cutout = the control; eased in 0.4s, out 1.4–2s |

| Where (0 saved Problems, not the Demo) | Spotlit control |
|---|---|
| Dashboard (every visit) | Create your first log, until a banner action |
| Dashboard, after a Get-started banner action | That page's nav item (rail, expanded or collapsed); phones: menu button, then the item in the drawer |
| Tracker (every visit) | Log attempt; phones: Log |
| Templates / Patterns (only arriving from the banner, once) | New template / New pattern |

| Where (the first Problem saved, not the Demo) | Spotlit control |
|---|---|
| Tracker: saved count 0 → 1 in a visit that opened with 0; once per app load, not on reload | Dashboard nav item; phones: menu button, then the item in the drawer |

## Icons
lucide-react at 16px (`size-4`), `strokeWidth={1.5}`.

## Layout
- **Left vertical nav** (220px): wordmark (links to the public page, `/home`; so does the phone drawer's), seven views with `g d / g t / g e / g p / g g / g s / g l`, then user menu (Google profile picture, else the email's initial), theme toggle and collapse button at the bottom. Content column (`PageColumn`, max 72rem) to its right.
- Icon-only rail: 56px.
- Nav items: no inline key hints. One tooltip per item, labelled or icon-only: "Go to Tracker" + chips `G` then `T` (`goShortcut`).

| Shortcut tooltip | |
|---|---|
| Opens | 600ms hover or keyboard focus (not on click); hovering on to the next item: at once |
| Closes | leave, blur, Escape, click |
| Where | rail only; not the phone drawer |
| Why | the one exception to "Tooltips only on data": teaches the `g` keys without cluttering the items |

| Width | Rail |
|---|---|
| below 640px | none: the drawer (title row's menu button) |
| 640–1023px | icon-only |
| from 1024px | labelled; collapses to icon-only with its foot button or `[` (not while typing) |

- Collapsed state: `rail` cookie, read by the app layout on the server, so the first frame has the right width (`components/shell/rail.ts`). Labelled layout: the `rail-wide` / `rail-narrow` variants in `tokens.css`.
- **Test ribbon**: Test only (`VERCEL_ENV=preview`, `isTestEnvironment`), never Production or local. A red `TEST` sash (`env-ribbon` tokens) across the top-right corner, fixed, click-through, below dialogs: 72px corner / 18px sash on phones, 96px / 20px from `sm`. Header actions keep clear of it with `me-ribbon` (24px / 32px, only when `<html data-test-env>`). No page height changes. The preflight checks it is on for Test, off for Production.
- The five list pages (Tracker, Templates, Patterns, Graph, Library) are full-bleed with a 16px gutter and share `ListPageHeader`: a fixed 64px title row with the page's actions, then the Filter bar. No lines inside the header or under Topic section headings: spacing separates; tables, sheets and cards keep theirs. The page scrolls below it. Nothing may sit between the title row and the search field or make the row wrap, so both stay on the same pixels when switching pages; `scripts/header-check.mjs` measures it. The other pages use `PageColumn` and `PageHeader`.
- **Graph controls**: title row bare, canvas clear (nothing floats on it, no lines).
  - Kind: a Filter field like Topic (Template, Pattern, Problem). Topics are the ring and always stay.
  - Reset view: right of Filter, like Sort / Collapse all. Camera and replay only; the filters have Clear.
  - Time bar: below the canvas, no top border, gray (`range-quiet`: gray track and handle, accent focus ring on the handle only).
- **Topic sections** (Templates, Patterns, Library; `Section`, `useSectionCollapse`, `lib/section-collapse.ts`): each header toggles its section; **Collapse all / Expand all** sits right of Filter in the Filter bar (`extra` slot, like the Tracker's Sort).

  | Aspect | Rule |
  |---|---|
  | Default | all expanded |
  | Look | `secondary` `sm` (Filter's height), list-chevrons icon, after the divider (kept when Filter is gone) |
  | Label | what a click does: "Collapse all" while any section is open, else "Expand all"; fixed width |
  | A11y | `aria-expanded`, `aria-controls` the sections; focus stays on it |
  | Single toggles | the button follows them; all closed by hand = Collapse all (a Topic added later arrives closed) |
  | Remembered | per page and browser, cookie `sections-<page>` (path-scoped to the page) read by the server, so the first frame is right; works for the tab when cookies can't be written |
  | Searching / filtering | results start all expanded; toggles there are not remembered; Clear returns to the remembered state |
  | Spacing | 40px under an open section only: closed headers stack as a tight list |
- **Overview and Editor** (Templates, Patterns): cards are for reading, the name (with a pencil) opens the Editor, a right-hand sheet of `max-w-article`. Nothing else on a card edits. Prose fields are `MarkdownEditor`s (Tab nests a bullet, else moves on); code fields are `CodeEditor`s (Tab indents; Esc, then Tab, moves on).
- **Detail sheet** (`features/knowledge/detail-sheet.tsx`): one shell for a template, a pattern, a Library item.
  - `DialogContent side="right"`, `max-w-article`; full-screen on phones.
  - Header bar: title, close. Sections: one column (`gap-6`, `p-4`), labels `text-12` medium `fg-muted` (as on cards).
  - Footer pinned to the bottom: other actions left; Close/Cancel, then the primary action, right.

  | Sheet | Order |
  |---|---|
  | Template Editor | Editor header; Signals, Data structures, Code examples, Time, Space, Variations, Pitfalls |
  | Pattern Editor | Editor header; Rule, Why, Example, Trap |
  | Library | name as title, Topic chip; the rest read-only (Markdown, code blocks as on cards); Related problems |
- **Editor header** (`EditorHeader`, `features/knowledge/editor-sheet.tsx`): above the body, in both Editors, new and stored items alike.

  | Row | What |
  |---|---|
  | 1 | Name / Title: full width, `h-10`, `text-16` medium |
  | 2 | Topic picker (rest of the row), then "Library original" while the copy is [untouched](../GLOSSARY.md) |
  | 3 | Link rows: Problems, Patterns, Templates, with their Suggested chips |
  | 4 | Links section, only while there are links of another kind (a template's old Topic links: seen, removed) |

  - No "Make it yours" box: the badge says it. The Why note stays on the copy (export), not shown.
  - Badge in the Demo too, as on cards.
- **Link rows** (`features/links/editable-links.tsx`): label, chips (× removes), "+" picker of that kind only. Saves at once, optimistically.

  | Where | Rows | Position |
  |---|---|---|
  | Problem details | Templates, Patterns | under the fields, above Attempts |
  | Template Editor | Problems, Patterns, Templates | Editor header, under the Topic |
  | Pattern Editor | Problems, Patterns, Templates | Editor header, under the Topics |
  | Tracker Links column | Templates, Patterns | popover from the cell (`links-cell.tsx`) |

  - Tracker columns: Name, Topic, Difficulty, Redo, Links (the Problem, merged over its rows) | divider | Date, Min, Solved?, Reflection (each Attempt). Redo: the Problem's Redo date (its latest Attempt's), highlighted once due. A saved Attempt's Date opens its Attempt view; the Draft attempt's (and a row not saved) is a date picker.
  - **Attempt view** (`attempt-view.tsx`, `?problem=<id>&attempt=<id>`, `sheet-stage.ts`): the problem sheet's second stage.

    | Part | What |
    |---|---|
    | Opened by | Problem sheet Attempt row (one button: date first, chevron last, reflection as 2 plain lines), grid Date of a saved Attempt, Dashboard Recent |
    | Header | ‹ Problem name (Back) · Open on LeetCode (icon only on phones) · Close |
    | Body | Date as title (`formatDayFull`) · Date, Minutes, Solved?, Redo date (4 columns; 2 and touch-sized on phones) · Reflection · Submissions · Delete attempt (confirm) |
    | Submissions (`attempt-submissions.tsx`) | Loaded when the view opens (`getSubmissions`, not with the Tracker). None: no section |
    | Submissions list | Newest on top (chips: newest first). `sm` up: list at the left (`w-64`): time (browser zone) · verdict in its tint · "41 / 62", or runtime when Accepted. Phones: a row of pill chips (time · verdict), scrolling sideways edge to edge, no bar; the chosen one kept in sight. Chosen: `accent-subtle` (+ `accent` border on chips) |
    | Chosen Submission | Verdict (`text-16`, tint) · "2 / 96 testcases passed" when not Accepted · Runtime, Memory with "beats N%" (Language when there is no code) · Error · Input, then Output and Expected side by side (mono blocks, `max-h-48`) · code (`CodeBlock lineNumbers`, language as caption, Copy) |
    | Starts on | The last Accepted, else the last (`defaultSubmission`) |
    | Keyboard | Tabs (`tablist`): one Tab stop, arrows (all four), Home / End move and choose; the chosen one is announced |
    | Loading | Under 200ms: nothing, then the section fades in. Longer: skeleton, then fade in. Failed: "Submissions not loaded" + Retry |
    | Saving | Through the Tracker store, as the grid; Minutes on blur/Enter, Reflection after a pause and on blur; refused text stays with "Not saved" + Retry |
    | Esc | Back to the Problem; again closes |
    | Demo | Read-only, no Delete |
  - Tracker widths: each column fits its widest value or header, nothing more; Reflection takes the rest. Number gutter: as wide as the widest LeetCode number listed (`gutterDigits`), none when no Problem has one. Topic chip compact (`px-1`) in cells.
  - Draft row: Done, then its shortcut in plain grey (`⌘↵`, `Ctrl↵` off Mac), no box; Reflection ends before them (`row-done`).
  - Problem limit line (Free): only when nearing (≥15), at or over the limit: "3 problems left on Free" + Upgrade (`limitNotice`). No bare count.
  - Tracker Links column: narrow, merged over the Problem's rows, last before the divider. Cell: first Template (else Pattern) as a small chip, then "+N"; none: a quiet "+" on hover/focus. Summaries come with the Tracker's data in one query; Suggested links only once the popover opens. Off for a Problem not saved yet; Demo: read-only, off when empty.
  - Picker before typing: a "Suggested" group, then same-Topic items, then most recently updated (`orderSuggestions`). Typing searches that kind only.
  - The Links section under them lists any other kind (a template's Topic links); no link shows twice.
  - Demo: no ×, "+" disabled with the demo hint.
- **Topic picker** (`features/knowledge/topic-picker.tsx`): the Editor header's second row, under the name.

  | Editor | Topics | Saved |
  |---|---|---|
  | Template | one (`topic_id`) | with Save |
  | Pattern | several (Topic links; hidden from its Links section) | at once, like links; a draft's on create |

  - Every Topic, in order; so do the Topic filter and "Add link" (the list scrolls). Topic sections: only Topics holding items.
  - `suggestions`: dashed chips after the chosen ones; a click adds. Demo: disabled.
- **Suggested links** ([matcher](concepts/matcher.md)): dashed chips, never linked without a click.

  | Where | Chips | Style |
  |---|---|---|
  | After each link row's "+" | up to 3 of that kind | `border-dashed border-line-strong`, `text-13 fg-muted`, number in mono |
  | Topic picker | up to 3 Topics (Template, Problem: only while it has none) | dashed, in the Topic's tint |
  | Problem details, Topic | as the Topic picker | as the Topic picker |

  - Follow the item's words and links as they change (debounced 400 ms), drafts too; the last answer stays until the next.
  - Chip: score ≥ 0.2 and ≥ half the best. Picker group: up to 5, ≥ 35% of the best.
  - No explanation text. Demo: hidden.

## Library
`/library` (sixth sidebar item): a list page like Templates and Patterns.

- `ListPageHeader`, Filter bar (search, Topic), one collapsible section per Topic: Templates first, then Patterns, each by title.
- Card: title, kind chip, one-line summary; a state line only once there is one (Unlocked, Added, Added, newer version).
- Name opens the detail sheet over the list (`/library?item=<slug>`, like `?template=`; `/library/<slug>` redirects). Kind and Topic chips and summary at once; the body follows from the server.

| State | Sheet | Footer |
|---|---|---|
| Locked | "Log an attempt" (related problems, "Log attempt"), then "Or recall it" (one textarea) | Unlock |
| Open | recall answer if any, body, Related problems, "Why are you adding this?", problems to link | "N of 3 left this week", "Make it yours" |
| Already added | "In your templates/patterns" (+ newer version, if any), body, Related problems | "Open yours" |

- Close and Back close the sheet. Demo: same sheet, controls disabled.
- Adopting lands in the Editor on the copy; card and Editor header say "Library original" until it is edited.
- No streaks, badges or confetti. Content rules: `docs/library-curation.md`.

## Words
Say less. A page has a title and actions, never a subtitle (`PageHeader` has no `description` prop). No helper sentences under headings, no "N items due" summaries, no counts that repeat what's visible. Counts appear only where they change something ("8 of 19" while filtering). Empty states are one short line.

## Dates and years
Day first, as `DD.MM.YYYY`. Stored as ISO days without a time; "today" is the viewer's.

| Where | Format | Why |
|---|---|---|
| Lists and dense columns (filter pills, Dashboard) | `22.11.` in the current year, `22.11.2025` in any other (`formatDateCompact`) | The year appears exactly when it differs from what one assumes |
| Tracker Date and Redo (narrow) | `22.11.` in the current year, `11.2025` in any other, then the whole date in the tooltip (`formatDateNarrow`) | Columns sized for `31.12.`; the year still shows when it differs |
| A date on its own (sheet, pickers, tooltips) | always with the year (`formatDate`, `formatDayFull`) | Nothing around it implies one |
| Heatmap | one calendar year at a time, chosen in its dropdown | The year is the frame |
| Investment axis | months (`Nov`, Januaries by year past 13); under 3 months shown, each week by its first day (`29 Nov`); a label exactly on an edge aligns inward | One lone month label leaves a short range unreadable |

Never a two-digit year (`22.11.25` reads like two days). No year headings: the Tracker can be sorted by anything. Streaks, redo dates and trends run across New Year; only the Heatmap and its "active days" belong to a year.

## Safe area (Installed app)
`viewport-fit=cover`, status bar `black-translucent` (ADR 0017): the page reaches under the status bar, notch and home indicator.

| Token / utility | Does |
|---|---|
| `--safe-top/right/bottom/left` | The device insets (`env()`), zero in a browser tab. The one place to read them |
| `body` padding | Starts every page below the top inset, clear of the landscape notch |
| `body::before` (`--status-bar`, #111 in both modes) | Solid strip behind the white status bar text, above sheets (z-60), click-through |
| `h-viewport`, `min-h-screen-safe` | Full height minus the top inset (and the demo banner) |
| `top-safe` | Sticky headers stick below the inset |
| `pt-safe` / `pb-safe` / `pl-safe` / `pr-safe` | Full-screen sheets keep clear of the insets |

## Theme
- Dark by default; stored per browser.
- Rail toggle (from 640px): cycles dark → light → system.
- Settings, Theme card (every width, the only control on phones): Dark / Light / System, saves on change.

## Overlays
- Tooltips: dark pill in both themes (light `inverse`; dark `element` + `line` border), 12px (`TOOLTIP_SURFACE`).
- Portal, fixed, clamped to the viewport: scroll containers never clip them (`useChartTooltip`).

## Banned
Gradients, glassmorphism, emoji in the UI, colored section backgrounds (except the Get-started banner: `get-started` fill + border, mixed from `heat-1`/`heat-2`), card shadows, centered hero layouts (the exceptions for gradient and centring: [Marketing surface](#marketing-surface); in the app only the Spotlight's glow, see [Motion](#motion)), and **arbitrary Tailwind values** (`p-[13px]`, `text-[#fff]`). `scripts/check-arbitrary.mjs` fails CI on arbitrary values outside `tokens.css`. Arbitrary *variants* (`data-[state=open]:`) are allowed.

## Marketing surface
The public pages (`/home`, `/privacy`, `/terms`, built from `src/features/landing/`) and the login page. Always dark (`data-surface="marketing"`), modelled on vercel.com/home. Every rule above applies, with these exceptions, which exist **only** here:

- **Light and fades.** Gradients are allowed only for these:
  - the **heatmap lamp** behind the "L" mark on the hero and the login page (`HeatmapLamp`, a canvas, scaled to the mark): light modelled on a halo-lit sign, so it hugs the L's outline (a tight rim, a wider halo, a soft wash; `lightAt` in `src/features/landing/lamp-light.ts`; its shimmer, breath and grain are shared with the Spotlight: `src/lib/lamp-glow.ts`, `lamp-canvas.ts`), with fine paper grain cut into the lit area. The same light reveals one GitHub-style year (53 × 7, the dashboard's cells and `heat-0`…`heat-4`) in a fixed, pre-filled pattern. Everything, empty squares included, fades into the background before the hero copy;
  - the **edge fade** (`mask-fade-y`) at the top and bottom of the testimonials wall.

  Never on cards, buttons, sections or the app.
- **The hero may be centred.** The hero's mark sits in the centre column; on the login page the form may be centred.
- **Display type.** `text-48` (48px) and `text-64` (64px) with `tracking-display` (-0.045em), for the page headline only.
- **Header logo.** Marketing headers (landing nav, login; the landing nav shows "LeetLog" at every width) use `Wordmark` at `size-6` with `text-16` "LeetLog", sized to their `h-16` bar and buttons; the app nav keeps 16px / `text-14`.
- **Pill buttons.** Hero calls to action are `Button` at `h-12 rounded-full px-6 text-16`.
- **Continuous motion**, both disabled under `prefers-reduced-motion`:
  - the **lamp** answers the mouse only near the mark: the side facing the pointer brightens (and the far side softens) without anything shifting, so no shadow appears, and the light flares as the pointer nears the mark. Further away the pull fades out smoothly, so a distant pointer leaves the light in its default state. On its own, patches of light shimmer around the mark and the whole breathes gently on an irregular rhythm (the only motion on touch devices); the lamp runs on its own clock, 3× the wall clock (`HERO_TEMPO`, twice the Spotlight's `TEMPO`). It follows slowly, so the light lingers. Position and intensity come from the pure `lampTarget` (`src/features/landing/lamp-motion.ts`); one animation loop redraws the canvas and stops while the hero is off-screen or the tab is hidden. The lamp is lit from first paint: `LampStatic` renders a plain server-side glow and the lit cells, and the canvas and the "L" start invisible and fade in together (700ms, one `data-ready` on the mark root, set after the first frame; `<noscript>` keeps the L shown without JavaScript). The year drifts slowly left (drawn twice so the seam never shows), single "days" pop up on it right of the stem and above the bar (scale in, hold, fade; at most 6), and a new day shoots a short arrow to a "Template" or "Pattern" label whenever none is on screen (about 65 a minute), one at a time, kept clear of the L and the pitch lines (`lamp-pops.ts`). Reduced motion: one still, lit frame, no drift, days or arrows. The login page's mark uses the same lamp.
  - the **testimonials** columns (3 / 2 / 1 by breakpoint) drift upward in an endless loop (`animate-scroll-up`, transform only), neighbours alternating slower and faster, pausing on hover. Reduced motion: a static wall. Launch guard: only quotes flagged `verified` show outside `next dev`; with none, the whole section is omitted (`testimonials-data.ts`).
  
  These two lift the "opacity and transform only" rule: the lamp redraws a canvas each frame.
- **Scripted demos** (loops, opacity and transform only, only while on screen; reduced motion and no JavaScript: the finished state, nothing moves):
  - the **Extension** section (`extension-section.tsx`): "Accepted" fades in (300ms), the Log panel slides in (500ms), holds, starts over (`extension-demo.ts`); the Reflection caret blinks.
- Otherwise motion is unchanged: at most `animate-fade-in` on the hero mark.

| Token | Value | Use |
|---|---|---|
| `text-48` / `text-64` | 48px / 64px | Headline (phone / `xl`) |
| `tracking-display` | -0.045em | Headline tracking |
| `py-section` (`spacing-section`) | 96px | Wide vertical gap between landing sections |
| `min-h-hero` (`spacing-hero`) | 85dvh minus the nav and the top inset | Hero height from `lg` |
| `min-h-hero-screen` (`spacing-hero-screen`) | 100dvh minus the nav and the top inset | Hero height below `lg` |
| `size-hero-mark` / `size-hero-mark-sm` | 320px / 192px | The hero "L" mark (`lg` / phone) |
| `max-w-landing` (`container-landing`) | 75rem | `LandingContainer`, the landing content column |
| `size-login-mark` | 128px | The login page's "L" mark |
| `--hero-mark` | black | The "L" mark's fill (hero and login) |
| `w-lamp-width` / `h-lamp-height` | 64rem / 32rem | The lamp's canvas behind the mark; its light fades out before the edges |
| `h-wall` (`spacing-wall`) | 640px | Testimonials wall height while it scrolls |
| `mask-fade-y` | linear mask | The testimonials wall's top and bottom fade |
| `animate-scroll-up` (`--scroll-duration`) | linear, infinite | A testimonials column's loop |

**Hero**: headline and the "Start free" (`/login?mode=signup`) and "See it in action" (`#product-shot`, only when signed out and the demo is off) pills on the left; signed in, just "Open app" (with `DEMO_ENABLED`, a "Try the demo" pill (`/demo`) replaces "See it in action"; the landing nav gets the same link from `sm`; the showcase below keeps `#product-shot`), the app icon's "L" without its box in the centre (solid black, no rim, lit from behind by the heatmap lamp), the pitch on the right in `gray-12` as four short stacked lines ("Explore patterns. / Build templates. / Connect it all. / Become a LeetCode mastermind."). Below `lg` it is one screen tall (`min-h-hero-screen`) and stacks: headline at the top, the mark in the middle of the screen, then the pills and the pitch. No logo strip.

**Landing showcase** (no heading, `aria-label="Product tour"`, `src/features/landing/showcase.tsx`, content in `showcase-data.ts`): the Dashboard, Tracker, Graph and Goal in one browser frame, then a dot per view and a quote.
- Views stacked in one grid cell, cross-fade (500ms): the frame never changes size (explicit `width`/`height`, `next/image`, lazy).
- Turns every 6s (`SHOWCASE_INTERVAL_MS`) only while on screen, tab visible, nothing inside hovered or focused, motion allowed; picking a view restarts the interval.
- Dots: a `tablist` (`role="tab"`, `aria-label="Show the Dashboard"`, arrow keys / Home / End).
- Quote: `SHOWCASE_QUOTE`, a placeholder ("Your LeetLog Creator"); one object to swap.
- Frame: 3:2, as wide as the screen's height allows (`max-w-showcase` = `(100dvh − 4rem nav − 5rem room) × 1.5`, at most the column): fits a 1280x800 or 1440x900 laptop.

Images: a real signed-in user, not the Demo (its banner and "Create account" are not the product).
- Persona: Peter (display name "Peter"; on the Assessment allowlist, so Goal shows; Easy, Medium and Hard solve times falling and converging over the 14 weeks: the profile's `pace`).
- Re-capture after persona data or app UI changes: a server with `NEXT_PUBLIC_DEV_LOGIN=true` and `FEEDBACK_GITHUB_APP_ID` / `FEEDBACK_GITHUB_APP_PRIVATE_KEY` set (placeholders; the nav then shows Feedback) (`pnpm demo:serve`, or `next dev` with `ALLOWED_EMAILS` empty) on the local stack. With `next dev` use `localhost`: it blocks its dev resources for `127.0.0.1`.
- Only Peter's profile changed: re-seed just him with `leetlog.only_persona` (command in the `supabase/seed.sql` header).

```
node scripts/capture-showcase.mjs http://localhost:<port> [--persona peter@leetlog.test] [--shots <dir>]
```

| Step | What |
|---|---|
| Sign in | Login page persona button (default Peter, `--persona` for another) |
| Theme | Dark, through the app's `leetlog-theme` setting |
| Viewport | 1440x960 (3:2) at 2x: 2880x1920 |
| Dashboard | Scrolled so the heatmap card is at the top: Topics, Recent, Solve time trend below; fails if the chart is not wholly in view |
| Hidden | Only the framework's dev badge; nothing focused (no autofocus ring); platform reads as Mac (⌘K) |
| Checks | No demo banner, a user menu, Feedback in the nav; every view rendered before any is written |
| Output | `public/landing/showcase-{dashboard,tracker,graph,goal}.webp` (WebP 80, 70–180 KB each), all or nothing, in this repo whatever the current directory |
| URL | Required; 127.0.0.1 or localhost; port 3000 (the demo server) needs `--allow-demo-port` |

- Same size for every view: the frame never shifts.
- Deterministic: Graph seeded, 300 fixed ticks; Dashboard shows relative dates, streak and year, so same day + same data + same sharp = same bytes.
- A dev server caches optimised images in `.next/dev/cache/images`: delete it to see replaced files.
- Look at the images before committing.

## Primitives (`src/components/ui/`)
| Primitive | Notes |
|---|---|
| `Button` | `primary` / `secondary` / `ghost` / `danger`; `sm` / `md` / `icon` (32px) / `icon-sm` (24px) / `icon-tap` (44px, 20px icon, focus ring inside: phone sheets) |
| `ListRow` | Full-width tappable row; button or `asChild`; hover `surface`, press `element`, inset focus; `size`: `tap` (44px, 16px inline, 14px) / `auto` (caller lays out); `tone`: `selected` / `highlight` |
| `TextButton` | Quiet text action ("Show more", "+N"): `fg-muted`, hover `fg` + underline; `tone="accent"` for link-like actions. `type="button"`, `asChild`; size and padding via `className` |
| `Input`, `Textarea`, `Label` | `Textarea tabIndents mono` for code (Tab = 4 spaces) |
| `Chip` | Tinted label; `appearance`: `chip` / `text` / `dot` |
| `ChipSelect` | Searchable popover of chips, check on the selected one |
| `MultiSelectList` | Checklist for "is any of" filters |
| `ProblemName` | LeetCode number + name, aligned |
| `DatePicker` | Compact calendar; ISO values, `DD.MM.YYYY` display |
| `Kbd` | Keyboard hint |
| `Card`, `CardHeader` | Hairline container |
| `Stat` | Label + tabular value |
| `EmptyState` | Left-aligned, icon + title + action |
| `Markdown` | GFM + Shiki code blocks |
| `MarkdownEditor` | One live Markdown field, no preview, no toolbar (ADR 0015); see below |
| `CodeBlock` | Shiki dual theme + copy button; `lineNumbers` adds an unselectable gutter; `text` = no grammar |
| `CodeEditor` | Code example field (CodeMirror 6); see below |
| `LinkPicker` | Search any entity and link it |
| `CardLinks`, `LinksPanel` (`features/links`) | Links by kind: the first 4 on a card, 12 in a sheet, then "+N"; no counting sentence |
| `Popover`, `Dialog`, `Tooltip`, `DropdownMenu`, `Command` | Radix / cmdk, restyled to tokens |

## Markdown field (`MarkdownEditor`)
Every prose field: Pattern Rule/Why/Example/Trap, Template text fields, the Tracker reflection, the Log sheet reflection.

| Type | Becomes |
|---|---|
| `**bold**`, `*it*`, `` `code` ``, Cmd+B / Cmd+I | bold, italic, inline code, as typed |
| `* ` / `- ` / `1. ` at a line start | bullet / numbered list |
| Tab or two spaces at an item's start / Shift-Tab | nest / un-nest (Tab on the first item moves on) |
| ⌘↵ | nothing in the field: the host saves |

- Markdown in, Markdown out (`markdown-editor-schema.ts`): `-` bullets, two-space nesting, empty lines dropped; an edit undone sends the text back as given (no dirty state from normalising). Round-trip tests over `content/library`, the seed text and typical notes.
- Look: `Textarea`'s box (accent border on focus) with the `.markdown` styles inside; grows, capped by the host (`max-h-reflection-max`).
- Lazy: Tiptap loads when a field mounts (the reflection cell preloads on hover); until then the rendered text shows in the same box. A failed load falls back to a plain textarea.
- Text with tables, HTML, images, task lists or link references stays a plain textarea, untouched.
- Read-only (Demo): rendered, not editable.

## Code field (`CodeEditor`)
A Template's code examples. Language: dropdown from `src/lib/code-languages.ts` (one entry per language: stored value, label, indent, editor grammar; the display grammars stay in `CodeBlock`); Python only for now, stored as `python`. An unknown stored value stays selectable as typed.

| Key | Does |
|---|---|
| Tab / Shift-Tab | 4 spaces to the next stop (selection: lines in) / lines out |
| Enter | keeps the indent; one more after `:` |
| `(` `[` `{` `"` | closed, matching bracket highlighted |
| Backspace in an indent | one level back |
| Esc, then Tab / Shift-Tab | leaves the field; a second Esc reaches the sheet (closes it) |
| ⌘↵ | nothing in the field: the host saves |

- Look: `CodeBlock`'s surface (`bg-surface`) in the field's border, no line numbers; colors = the Shiki theme's (`--code-*` in `tokens.css`, light and dark). 6 lines high at least, grows to `max-h-code-max`, then scrolls.
- Lazy: CodeMirror and the grammar load when a field mounts; until then the code shows as plain text in the same box. A failed load falls back to `Textarea tabIndents mono`.
- Read-only (Demo): highlighted, selectable, Tab moves on.
