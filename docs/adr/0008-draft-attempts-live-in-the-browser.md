# A new Attempt is a draft in the browser until it has content

Status: accepted.

## Context

"Log attempt" inserted an empty Attempt immediately (and, for a new Problem, the Problem too). A misclick or a change of mind left an empty Attempt that counts everywhere: Heatmap, Streak, Redo, Problem limit. The flow now puts the user straight into the new row, so it must be free to back out.

## Decision

A new Attempt starts as a **Draft attempt**: a row in the Tracker's browser state only, at most one at a time. The first value entered, or Done, inserts it with everything entered so far in one write. Esc, or leaving the row while it is untouched, forgets it; nothing was written, so nothing needs deleting. A new Problem is part of its draft. After the insert the row is an ordinary Attempt with per-cell saving; edits made while the insert is in flight wait for it.

## Considered options

- **Insert at once, delete if untouched.** No new concept, but a closed tab, a crash or a lost connection leaves the litter, other devices see it meanwhile, and a Free user at 19 Problems hits the limit by looking.
- **A form (dialog) with Save and Cancel.** Familiar, but a second place to enter what the row already edits, and it covers the history one wants to see.

## Consequences

- Closing the tab with an untouched draft loses nothing but the date. Values already entered are saved.
- Anything reading Tracker state must know that one row may not exist in the database yet (the sheet's history and the limit count leave it out).
- The table's order is frozen while a draft is open, so entering a value never moves the row being typed in.
