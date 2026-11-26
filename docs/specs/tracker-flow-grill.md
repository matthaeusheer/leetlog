# Tracker flow: grill

Interviewer vs. a daily user who logs the attempt right after solving, hands on the keyboard. Decisions only.

## Logging an attempt

- **Q: What is wrong today?** "Log attempt" writes an empty Attempt at once. The sheet stays open on top of it, the row is somewhere in the table, nothing says it is new, and a misclick leaves an empty Attempt behind.
  **A:** One flow for every entry point: the sheet closes, the new row is scrolled into view, tinted mellow yellow, the date is today, and the cursor is in **Min**, so typing `25` just works.
- **Q: When does it reach the database?** At once and deleted if untouched, or only once there is something to save?
  **A:** Only once there is something to save (ADR 0008). A **Draft attempt** lives in the browser; the first value entered saves it, from then on every edit saves itself like any other cell. "Done" saves a Draft attempt as it is: a date alone is a legitimate log.
- **Q: And a new Problem picked from the LeetCode list?**
  **A:** Same. The Problem is part of the draft; discarding the draft leaves neither Problem nor Attempt. It does not count toward the Problem limit until saved. Its details sheet (links, delete) opens only after it is saved.
- **Q: Enter?**
  **A:** In Min: save and go to **Solved?** (the next thing you know after the time). On a picker it opens the picker, as anywhere. Ctrl/Cmd+Enter anywhere in the row is Done. In the reflection editor it keeps its meaning (save the note).
- **Q: Esc?**
  **A:** It undoes the innermost thing: first an open picker or an unsaved value in a cell, then the draft. An untouched draft disappears; one with values is already saved, so Esc only ends the highlight.
- **Q: Leaving?**
  **A:** Moving to another control ends the draft the same way: untouched is dropped, touched stays. Switching to the LeetCode tab, scrolling, or clicking empty space is not leaving. Clicking away must not move the target under the pointer: the row goes only after the click was delivered.
- **Q: What does "done" look like?**
  **A:** A **Done** button at the right end of the row, pinned there when the table scrolls sideways (floating over the reflection: the actions column holds only the "..." menu). While untouched, an X beside it discards; after that the usual "..." menu (with Delete) is back.
- **Q: The date is today, the sort is newest first, and I change the date or Solved?: does the row jump?**
  **A:** No. The order is frozen while drafting. On Done the row takes its place, and the table follows it.
- **Q: A filter hides the new row?**
  **A:** The search and filters are cleared, only then. The sort is kept.
- **Q: A second "Log attempt" while one is open?**
  **A:** Same Problem and untouched: back to that row. Otherwise the open one ends as if left.
- **Q: Saving fails?**
  **A:** The row stays with what was typed, marked, whatever the user does next (leave it, log another, filter, reload), until a try succeeds or the user deletes it. Retry is on the row, and a bar above the table says how many are not saved and tries them all; an edit or Done tries again too. After leaving the Tracker the values wait in the tab and are sent on the next visit, quietly.
- **Q: The answer was lost but the row was saved?**
  **A:** Trying again updates it (own rows only). Deleting it asks the server too.
- **Q: A second attempt of a Problem that is still being saved?**
  **A:** It waits for the Problem, and stays (retryable) when the Problem is refused.
- **Q: Looking something up in another window while typing?**
  **A:** Not leaving and not a blur: the cursor and the half-typed value stay. The same when the row is scrolled out of view.
- **Q: Entry points?**
  **A:** Sheet, a row's "..." menu, "+ Log attempt" at the top (its picker in a popover; `/` opens it), the dashboard (through the sheet), and `/tracker?log=<problem>`. All call one function. (Updated by `ui-polish-grill.md` B: the row's "+" is gone.)

## Search

- **Q: Focus on open?**
  **A:** Yes, when the pointer is a mouse, the URL does not point at a Problem, and the user is not already somewhere else by the time the page is ready. Not on touch: the keyboard would cover the list.
- **Q: That swallows the `/` and `g` keys.**
  **A:** `/` in the empty search field still goes to "Log an attempt" (no Problem name starts with a slash). `g` navigation needs Esc first (Esc leaves an empty search field). Accepted: the focus was asked for.
- **Q: What does it find?**
  **A:** Name, LeetCode number, Topic, Difficulty; each word may match a different one ("hard graph"). Typos are forgiven only when nothing matches exactly: otherwise "hard" would also find "Hand of Straights".

## Sorting

- **Q: How?**
  **A:** Click a column header: first direction, other direction, back to the default (newest first). `aria-sort` on the sorted column, an arrow, a faint arrow on hover for the others. Headers no longer open a menu: one click, one intent; filtering is the Filter button's job.
- **Q: Reset?**
  **A:** The Sort button in the filter bar turns into a pill, like the filter pills, whenever the order is not the default; its X resets. One element, so the keyboard focus stays.
- **Q: Mobile?**
  **A:** Most headers are off-screen; the Sort button lists the columns, at every width.
- **Q: URL?**
  **A:** `?sort=topic` ascending, `?sort=-topic` descending, nothing for the default. Unknown values are ignored.
- **Q: Ties?**
  **A:** Newest first, then name. Empty values are last in both directions.

## Years

- **Q: Year in the date, or year headings?**
  **A:** Headings only make sense while sorted by date and add rows of another kind to a windowed table. Year in the date.
- **Q: Always?**
  **A:** No: 400 rows saying 2026 is noise. A date in the current year has no year (`22.11.`), any other year is spelled out with four digits (`22.11.2025`, not `25`, which reads like a day). Where a date stands alone (sheet, pickers, tooltips) it is always complete. Written down in `docs/design.md`.
- **Q: The dashboard's Recent list shows no year at all.**
  **A:** It is being rebuilt in another package; the rule is in `design.md` for it to follow.
