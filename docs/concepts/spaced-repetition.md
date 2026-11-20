# Spaced repetition: a fixed ladder

Spaced repetition schedules a review just before you would forget something. Each successful recall makes the memory last longer, so the gaps between reviews can grow. LeetLog uses the simplest version that works: a **fixed interval ladder** `[1, 3, 7, 21, 60]` days. **Got it** moves a pattern one rung up; **Again** drops it back to 1 day. Algorithms such as SM-2 and FSRS adapt each card's intervals to its history and to how hard you rate it. That pays off for thousands of flashcards. For a few dozen pattern cards reviewed alongside real problem-solving, it adds tuning and opacity without a real benefit.

## The ladder

```mermaid
stateDiagram-v2
    direction LR
    [*] --> d1: new pattern (due tomorrow)
    d1 --> d3: Got it
    d3 --> d7: Got it
    d7 --> d21: Got it
    d21 --> d60: Got it
    d60 --> d60: Got it
    d3 --> d1: Again
    d7 --> d1: Again
    d21 --> d1: Again
    d60 --> d1: Again
    d1 --> d1: Again
```

## How it works here

- `src/lib/srs.ts` → `LADDER = [1, 3, 7, 21, 60]` and `nextInterval(current, gotIt)`. Values that aren't on the ladder snap to the next rung. Tested in `src/lib/srs.test.ts`.
- `patterns.review_interval_days` (default 1) and `patterns.next_review` (default tomorrow) hold the schedule.
- `src/features/patterns/actions.ts` → `reviewPattern(id, gotIt, today)` sets `next_review = today + nextInterval(…)`. `today` is the viewer's local date (`tz` cookie → `src/lib/timezone.ts`), so a review at 23:30 counts for that day.
- `due_items(today)` returns patterns with `next_review <= today`. The dashboard's **Due** panel opens the recall dialog: you see the title, try to recall the rule, reveal it, then answer with **Again** (`1`) or **Got it** (`2`).
- Problems use the same panel with explicit dates instead of a ladder: `redo_on` / `review_on` are due when they've passed and there's no newer attempt of the problem (handover §4.5).

## Fixed ladder vs SM-2 vs FSRS

| | Fixed ladder | SM-2 (SuperMemo, Anki's classic) | FSRS |
|---|---|---|---|
| State per card | interval | interval, ease factor, repetitions | stability, difficulty, retrievability |
| Inputs | Got it / Again | grade 0–5 | Again / Hard / Good / Easy + full history |
| Predictable? | Fully | Mostly | Opaque without the model |
| Needs tuning | No | Ease hell is common | Fits parameters to your history |
| Best for | Dozens of cards, alongside practice | Hundreds of cards | Thousands of cards, long horizons |

Why fixed here: the patterns are few, they're reinforced every time you solve a related problem, and the honest question is binary ("could I state the rule?"). A predictable schedule is easier to trust and to explain. If the deck grows large, swapping `nextInterval` for FSRS is a local change.

## Pitfalls

- **Grading generously**: "Got it" should mean you said the rule *before* revealing it.
- **Review backlog after time off**: everything overdue comes due at once. Review the oldest first; the ladder resets nothing by itself.
- **Timezones**: computing "today" on the server in UTC would make evening reviews land on the wrong day. That's why the `tz` cookie exists.

## References

- Ebbinghaus, *Über das Gedächtnis* (1885); Murre & Dros, [Replication and Analysis of Ebbinghaus' Forgetting Curve](https://doi.org/10.1371/journal.pone.0120644) (PLOS ONE, 2015)
- Woźniak, [SuperMemo algorithm SM-2](https://super-memory.com/english/ol/sm2.htm)
- [FSRS: The Algorithm](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm)
- Cepeda et al., [Distributed practice in verbal recall tasks](https://doi.org/10.1037/0033-2909.132.3.354) (Psychological Bulletin, 2006)
- Leitner, *So lernt man lernen* (1972), the box system a fixed ladder resembles
