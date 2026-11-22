# A new Attempt is a draft in the browser until it has content

Status: accepted.

## Context

"Log attempt" inserted an empty Attempt immediately (and, for a new Problem, the Problem too). A misclick or a change of mind left an empty Attempt that counts everywhere: Heatmap, Streak, Redo, Problem limit. The flow now puts the user straight into the new row, so it must be free to back out.

## Decision

A new Attempt starts as a **Draft attempt**: a row in the Tracker's browser state only, at most one at a time. The first value entered, or Done, inserts it with everything entered so far in one write. Esc, or leaving the row while it is untouched, forgets it; nothing was written, so nothing needs deleting. A new Problem is part of its draft. After the insert the row is an ordinary Attempt with per-cell saving; edits made while the insert is in flight wait for it.

"Being logged" and "not saved" are separate. A row whose insert fails keeps its values and stays in the list, marked, until a later try saves it or the user deletes it: leaving, Esc, a filter or another draft do not remove it, and there may be several. A copy of it is kept in the tab (`sessionStorage`, per user, stamped with when it was written), so leaving the Tracker or reloading does not lose it. The next visit compares the copy with what the database has now: a row it has exactly as inserted (the answer was lost) is sent again quietly; a row it does not have is shown as not saved, for the user to send or discard, since it may have been deleted elsewhere on purpose; a copy whose attempt was changed elsewhere since, whose Problem is gone, or that is older than a week is dropped. Copies are cleared on sign-out and when leaving the demo, and a page of another user clears them too.

Inserts can be repeated. The row's id is made in the browser, and when an insert is refused the server updates the caller's own row of that id if there is one. So a retry after a lost answer is safe.

## Considered options

- **Insert at once, delete if untouched.** No new concept, but a closed tab, a crash or a lost connection leaves the litter, other devices see it meanwhile, and a Free user at 19 Problems hits the limit by looking.
- **A form (dialog) with Save and Cancel.** Familiar, but a second place to enter what the row already edits, and it covers the history one wants to see.

## Consequences

- Closing the tab with an untouched draft loses nothing but the date. Values that were entered have been sent, but closing the tab before the server confirmed them, while it is unreachable, loses them: the copy lives as long as the tab. A value still being typed is not sent.
- Only new rows are kept like this. A refused edit of a saved Attempt is undone with a message, as everywhere in the Tracker.
- Anything reading Tracker state must know that some rows may not exist in the database (the sheet's history, the counts and the Problem limit leave them out).
- Deleting a row after an unanswered insert has to reach the server, because it may be there.
- A new Problem and its first attempt are two statements, not one transaction. If the attempt is refused and removing the Problem fails as well, the Problem stays (and counts toward the Free limit); the row is then marked as possibly saved, trying again completes it and deleting it removes the Problem on the server. A database function would make it atomic; not worth a migration while the retry heals it.
- A copy in the tab is only as fresh as the page's data: within the client cache's 30 seconds a change made elsewhere may not be seen yet.
- Undoing a refused edit shows the last value the server took for that field, and only when no later edit of the field is still on its way.
- The table's order is frozen while a draft is open, so entering a value never moves the row being typed in.

## Accepted limits

- Leaving is decided on the press and applied on release. Buttons in toasts count as "another control". After any mouse use the row treats focus moves as pointer-driven until the next key press, so a focus move by a screen reader's virtual cursor (VoiceOver) after mouse use does not count as leaving the row.
- After a lost answer, a request still on its way could reach the server after a later delete of the same row. Treating such rows as "may exist" is sound only if Server Actions are sent one at a time by the client, which they are believed to be (not verified).
