# Heatmap by month: grill

Interviewer vs. a LeetCode streak-chaser who loves the GitHub/LeetCode heatmap. Decisions only.

- **Q: What is wrong today?** Clicking a cell leaves a blue circle (the browser focus ring on a focusable SVG rect). The year is one continuous GitHub-style strip, so months bleed into each other.
  **A:** Drop the mouse-focus ring (keep a keyboard ring). Draw each month as its own block with a small gap, month label above each block, Mon/Wed/Fri on the left.
- **Q: "Submissions"?** The glossary says Attempt, not submission.
  **A:** Superseded (see "Follow-up" below): the header first repeated the progress card's numbers; it now holds only the year dropdown.
- **Q: Which streaks does the header show for a past year?** (superseded, see Follow-up)
  **A:** Active days and Max streak are for the shown year. Current streak counts back from today for the current year, and from 31 Dec for a past year. A streak may start in the year before; the count follows the real days.
- **Q: Year selector?**
  **A:** Basic dropdown at the top right: years that have attempts plus the current year, newest first. Replaces the button row.
- **Q: Fast?** Fetching per year means a spinner.
  **A:** No. `dashboard_stats` already aggregates `daily` on the server in the one dashboard request, cached 30 s by `staleTimes` (`docs/specs/navigation-speed.md`). Keep that: year switching is instant from that payload, and writes keep emptying the cache as before. Shrink the payload instead: the aggregate returns at most 6 distinct problem names per day (the overlay shows 5 then "...") rather than every name.
- **Q: Hover overlay?**
  **A:** Just the problem names, one per line, first 5, then "..." when there are more. Empty days show nothing. Same text goes into the cell's aria-label.
- **Q: Distinct names or attempts?** Redoing a problem twice in a day.
  **A:** Distinct problems per day, in the order first attempted. The cell colour still counts attempts.
- **Q: Scope?** Change nothing else on the dashboard. Colours, legend steps (Less..More) and intensity thresholds stay.
- **Q: Glossary?** Add **Heatmap**, **Active day**, **Streak**.

## Follow-up: labels and repeated stats

Interviewer vs. a picky UI designer. User feedback: month labels should be centred on each month block; stats (attempts, streaks, ...) must not be repeated, only the year dropdown may stay.

- **Q: Which header stats are duplicates?** The progress card already shows Streak, Best streak and Active days for the year; "attempts in YEAR" is the same information as the cells.
  **A:** All of them go, even a heatmap-only number: the user said no repeats. The header keeps only the year dropdown, right-aligned. The Less..More legend stays (it explains colours; not a statistic).
- **Q: Dead code?** `yearSummary` served only the header.
  **A:** Delete it and its test. `currentStreak`, `longestStreak`, `activeDaysInYear` stay: the progress card uses them.
- **Q: Label centring on narrow blocks?** A month can be 4 or 5 columns wide.
  **A:** Centre on the block's cell width (`text-anchor: middle`); the narrowest block (about 55 units) still fits a 3-letter label (about 20 units).
