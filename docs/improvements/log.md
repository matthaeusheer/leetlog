# Improvement log

One entry per Improvement proposal, newest first. Written only by `/improvement-feedback` and the daily run's harvest (ADR 0025). Format:

```markdown
## YYYY-MM-DD #<pr> <title>
- **Verdict**: accepted | revised | rejected | rejected (not now)
- **What**: one line on what changed
- **Why proposed**: one line
- **Owner**: "<the owner's words, verbatim>"
- **Lesson**: <the lesson taken, or "none">
```

A revised proposal gets one entry per round, the latest on top.

<!-- entries below -->

## 2026-12-07 #544 Write the Reflection in place on the Problem sheet's Attempt rows
- **Verdict**: rejected
- **What**: Each Attempt row on the Problem sheet edits its Reflection in place; empty ones show "What did you learn?"
- **Why proposed**: phone path took 4 taps through the Attempt view; finishes Edit in place (#442, #464)
- **Owner**: "I would reject this then, since it clutters everything"
- **Lesson**: Avoid rule sharpened: clutter outweighs saved taps

## 2026-12-07 #544 Write the Reflection in place on the Problem sheet's Attempt rows
- **Verdict**: accepted
- **What**: Each Attempt row on the Problem sheet edits its Reflection in place; empty ones show "What did you learn?"
- **Why proposed**: phone path took 4 taps through the Attempt view; finishes Edit in place (#442, #464)
- **Owner**: "accept simplification, nice. I am a little concerned though that there will be thousands of "What did you learn?", especially after a full import of leetcode or so."
- **Lesson**: Avoid: no repeated per-row prompt text; it scales with imported data

## 2026-12-06 #464 Write the Reflection on its Tracker cell, without a Save button
- **Verdict**: accepted
- **What**: Reflection editor opens on the cell itself; Save button and "⌘↵ to save" line removed
- **Why proposed**: owner's #442 example; one step, one button and one line fewer
- **Owner**: "small improvement, not disruptive, makes UX cleaners, I like it"
- **Lesson**: Make it easier, not bigger: now also "small and not disruptive"; Edit in place confirmed
