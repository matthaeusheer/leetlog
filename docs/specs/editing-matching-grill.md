# Editing, topics, matching, first run: grill

Panel (PM, UI/UX, Architect) on the owner's feedback of 2026-11-27. Decisions only. ⟲ = worth revisiting.

## Grouping

| Work item | Covers | Blocked by |
|---|---|---|
| A. One-field Markdown | Live Markdown editor everywhere text is Markdown | — |
| B. Topic picker | Topic left of the title in both Editors; every Topic offered everywhere | — |
| C. Matcher | Local ranking of Suggested links, shown in Editors and Problem details | B |
| D. First run v2 | Empty Dashboard + Get-started banner, smooth Spotlight | — |

## A. One-field Markdown

- **Q: Input and preview, or one field?** **A:** One field that is both: type `**fat**` and it turns bold, `* ` or `- ` starts a bullet, Tab / two spaces nest it. No preview pane.
- **Q: Which engine?** **A:** Tiptap (ProseMirror) with its Markdown extension, loaded lazily. Obsidian-style CodeMirror was the alternative: lossless, but markers stay visible on the active line, which is the "two fields" feeling again. ⟲
- **Q: Stored as?** **A:** Markdown, as today (ADR 0015). Nested lists serialise with two-space indents. Round-trip tests over the Library content and seed text.
- **Q: Where?** **A:** Every Markdown field: Pattern Rule/Why/Example/Trap, Template text fields, the Tracker's reflection editor, the phone Log sheet's reflection. Code examples stay code fields.
- **Q: Toolbar?** **A:** None. Markdown shortcuts and Cmd+B / Cmd+I only.

## B. Topic picker

- **Q: Where?** **A:** First thing in the Editor: a Topic picker left of the title, on one row. Pattern: several Topics (still stored as Topic links). Template: one Topic.
- **Q: Which Topics?** **A:** All of the user's Topics, in their order. Same for the Topic filter on Templates and Patterns, and for Topics in "Add link" (no cut at 4). Topic sections still list only Topics that hold items.

## C. Matcher

- **Q: What does it do?** **A:** Ranks the user's Topics, Templates, Patterns and Problems against the item being edited, so "Tree recursion order" proposes the Trees Topic and a DFS Template.
- **Q: AI?** **A:** No model. A local hybrid ranker (ADR 0016):

| Signal | What |
|---|---|
| Concepts | A curated DSA lexicon in the repo (phrases and aliases → concepts, concept → related concepts and Topics). "post-order", "recursion order" → tree traversal → DFS, Trees. One hop of spreading with decay. |
| Words | BM25 over title and text, light stemming, stop words, markdown stripped. |
| Typos | Character trigrams ("preorder" ≈ "pre-order"). |
| Graph | Shared neighbours: items linked to the same Problems or Topics. |
| Topic | Same Topic boosts. |

- **Q: Where does it run?** **A:** Server action, pure scorer module. Candidates: the user's own rows (bounded). Debounced while typing. Target: under 20 ms for 1000 candidates.
- **Q: Shown how?** **A:** **Suggested links**: up to 3 dashed chips after each link row (Topics, Templates, Patterns, Problems) and a "Suggested" group on top of each picker. One click links. Never linked automatically. No explanation text.
- **Q: Quality bar?** **A:** A golden set of queries → expected top hits in tests (e.g. tree recursion order → Trees, DFS). Precision@3 checked in CI.

## D. First run v2

- **Q: Welcome card?** **A:** Gone. The empty Dashboard (panels with their own empty states) under a **Get-started banner**: "Create your first log", "Write a template", "Add a pattern". Shown while the user has no Problem. Never in the Demo.
- **Q: What does a banner action do?** **A:** Spotlights the matching nav item (Tracker, Templates, Patterns; the menu button on phones). Arriving there spotlights the page's button: "Log attempt" (every Tracker visit while no Problem), "New template" / "New pattern" (only when arriving from the banner).
- **Q: Why was the old beam weak?** **A:** Inside the border, lost on a white button; conic gradient speeds up and slows at corners.
- **Q: New Spotlight?** **A:** Outside the control (a few px off), an SVG path along the rounded rectangle with a bright comet head and a fading orange tail, constant speed, soft glow. About 3 laps over ~4.5 s, easing in and out. The rest of the page dims a little for the first second. Clicks pass through. Reduced motion: a still ring, no dim. ⟲ duration

## Out of scope

- Embeddings, any AI model or network call for matching.
- Rich text beyond Markdown (tables, images).
- Matching across users or from the Library.
