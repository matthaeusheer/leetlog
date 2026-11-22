# Per-page search and one filter bar instead of a global search

Status: accepted.

## Context

LeetLog had one global search palette (Cmd/Ctrl+K from the sidebar) that called a Server Action with full-text search on every keystroke. Only the Tracker had filters. A user with 500 Problems and 40 templates wants to narrow the page they are on, with the keyboard, and Templates, Patterns and Graph had no way to. Patterns were also grouped by a free-text `section` while their badges were Topics, so a pattern could carry a "Graphs" badge on a page with no "Graphs" section.

## Decision

- Remove the global palette and the `searchAll` action. `g` + key navigation stays.
- Each list page (Tracker, Templates, Patterns, Graph) has its own search, focused with Cmd/Ctrl+K (the browser's binding is cancelled with `preventDefault`). It filters in the browser over data the page already loaded: no request, so nothing changes for navigation speed (`docs/specs/navigation-speed.md`), and the item links still do not prefetch.
- One `FilterBar` (`src/components/ui/filter-bar.tsx`) and one matcher (`fuzzyScoreFields` in `src/lib/fuzzy.ts`) serve all four pages. The Tracker keeps its extra fields; the others offer Topic.
- Topics are the only vocabulary. Templates and Patterns are laid out in one section per Topic from `groupByTopic`, the same list that makes the badges and the filter options. A pattern with several Topics is listed in each; items without one are last. `patterns.section` stays in the database (imports and exports use it) but is not shown or edited.

## Consequences

- Matching is in the browser: fine for hundreds of items, and it needs the whole list on the page (already true).
- Searching reflections or code across the whole log is no longer possible from one place. The `search` SQL function remains in the database, unused, and can back a future "search everything" if it is wanted.
- A test asserts that every Topic badge of a pattern has a section that lists it.

## Alternatives rejected

- Keeping the palette next to page search: two searches with the same shortcut.
- Grouping by the primary (first) Topic only: a pattern's other badges would have no section.
