# Library: design

Status: phases 1 and 2 are built (ADR 0011; the item page is now a sheet over the Library list, see `docs/design.md`; content rules in `docs/library-curation.md`); phases 3 and 4 are not. Where ADR 0011 differs from this text, the ADR wins (the locked teaser is the summary only; the body is behind a database function; launch set of 30 Templates and 20 Patterns). Originally written as input for `/to-spec`. Decisions are marked **[D#]**; unresolved items are in "Open questions". Terms are in `GLOSSARY.md` (Library, Library item, Adoption, Unlock, Why note).

## 1. Problem and goal

LeetLog's thesis: being good at LeetCode is patterns, a toolbox of templates, and the links between them, built gradually. Today a new user starts with one Pattern and one Template (Hash Map; package B) and writes everything else themselves. That is the right default, but writing a Sliding Window template from nothing on day 3 is slow, and a blank toolbox is discouraging.

The **Library** is a curated, opt-in catalog of the most important patterns and templates. A user can adopt an item into their own knowledge. It is a menu, never a feed: nothing is added unless the user chooses, and the choice is deliberately not free (friction by design), because a pile of imported notes the user never worked for teaches nothing. Success is a user whose own Templates and Patterns carry their own words, not a big count.

## 2. The grill (four personas)

Personas: **SD** senior developer, **PM** product manager, **LC** LeetCode/NeetCode specialist, **LR** learning researcher/coach. Condensed to the points that moved the design.

**What is in it, and how big is an item?**

- PM: Ship a big library, it is the selling point: "200 templates".
- LC: A big library is the failure mode. Interviews are about roughly 15 to 20 ideas. NeetCode 150 already groups them: two pointers, sliding window, binary search, stack, linked list, trees, heap, backtracking, graphs, 1-D/2-D DP, intervals, greedy, bit tricks, tries.
- LR: Agree with LC. Every extra item is another thing to review. Quality over count.
- SD: Granularity: one item per reusable idea, not per problem. "Sliding window" is a template; "Longest substring without repeats" is a problem that uses it. And the existing schema has two different shapes (Template: signals, data structures, complexity, variations, pitfalls, code; Pattern: rule, why, example, trap), so the library needs both kinds, not one blended kind.
- Converged: **[D1]** about 20 Templates and about 25 Patterns at launch, hand-curated, one item per reusable idea, matching the two existing shapes. Growth is slow and by editorial decision, never by import.

**Where does the content come from, and who owns it?**

- SD: If we copy NeetCode's or a book's write-ups we have a licensing problem, and the content goes stale unowned.
- LC: Problem statements and editorials are copyrighted; the idea of "two pointers" is not. Write our own wording, link to LeetCode problems by number only (as the Tracker does).
- PM: First-party content is also a moat and an SEO surface later.
- LR: Authorship matters for learning too: text in one consistent voice, short, with the trap stated, beats a patchwork.
- Converged: **[D2]** first-party authorship, original wording, no copied editorial text, problems referenced by LeetCode number and name only. Code samples are original and Python first, matching `code_examples.language` default. **[D3]** English only at launch (the app is English); no translation layer yet. Items live as versioned content in the repo (reviewed by PR), seeded into a `library_items` table by migration/seed script. No user-submitted or community items (moderation, licensing and quality cost with no learning upside).

**Copy or link?**

- SD: Linking is elegant (one source of truth, fixes propagate), but then the user's own notes would hang off an object they do not own, and edits are impossible. Copying is simple and fits RLS: every row is owned by `user_id`.
- PM: Copy also means the user's data stays intact if we retire an item.
- LR: Copy has a learning upside: the **generation effect**. Editing the copy into your own words is the point. A live link makes the item feel like "someone else's page".
- LC: But when we fix a wrong complexity claim, copiers should be told.
- Converged: **[D4]** Adoption **copies** the item into the user's own `templates`/`patterns` row (plus `code_examples`). The copy is fully theirs: editable, deletable, linkable like anything else. The row remembers where it came from (`library_item_id`, `library_version`) so we can show "a newer version exists" and a read-only diff, never an auto-update (**[D5]**). Deleting an adopted item deletes only the user's copy; the library item can be adopted again (a deliberate re-add, again through the gate).

**Friction: how do we stop blind import?**

- PM: Friction costs conversion. Every gate loses users. Keep it light.
- LR: The friction is the product. Retrieval practice and desirable difficulty: the user should try to recall or work the problem first. Without it, adoption is passive reading, which feels productive and is not.
- LC: Practically, people want a pattern at the moment they are stuck. "Attempt first" fits: you meet the pattern after you fail a problem that needs it.
- SD: Needs to be cheap to enforce and impossible to fake in a way that matters; but we should not pretend to police honesty. A stubborn user can log a fake attempt. That is fine: the friction is a nudge that costs them effort, not a lock.
- PM: And Free has a 20-Problem limit, so "solve related problems first" must not be a paywall by accident.
- Converged, in layers **[D6]**:
  1. **Browse is free and unlimited.** Reading a library item's summary (name, when to use, a "signals" teaser) is open to all. The full body is hidden until step 2 or 3 (**[D7]**, see below).
  2. **Attempt first (Unlock).** An item is *unlocked* for adoption once the user has logged at least one Attempt on a Problem the item is tied to (the library lists its related LeetCode problems; the user's Problems are matched by LeetCode number), or has passed a short **recall prompt**: before the body shows, they type from memory when they would use this idea, any text of at least 20 characters, which is stored as their first draft. Either route satisfies it; no grading.
  3. **Why note (required).** Adoption asks one question: "Why are you adding this?" (1 to 2 sentences, required, max 280 chars). It is stored on the copy and shown on the item, which also seeds the user's own reflection.
  4. **Own words (nudge, not a gate).** The copy opens in the editor with a prominent "Rewrite one section in your own words" prompt and a marker "Imported, not yet yours" until the user edits any field. Unedited items stay flagged on the Library/Templates list ("From library, untouched") and appear in the review nudge.
  5. **Pace limit.** At most **3 adoptions per rolling 7 days** on every Plan (**[D8]**), to prevent bulk import. Not a monetization lever.
  6. **No "Adopt all" / no bundles / no import-from-url.** Absent on purpose.
- LR: One thing more: surface each adopted item again later, tied to the user's Problems (spaced review), not as a separate flashcard system. The Tracker already has `redo_on`/`review_on`; reuse them.
- Converged **[D9]**: no new scheduler. When the user logs an Attempt on a Problem linked to an adopted item, the existing review flow can suggest the item. Spaced-repetition for library items themselves is out of scope here.

**Plans (Free / Pro / Lifetime)**

- PM: Gating the library behind Pro is tempting.
- LR + LC: Gating the learning core behind a paywall contradicts the "no shortcut, gradual" message, and the pace limit already shapes behaviour. Plan limits today only affect Problems (Free: 20).
- SD: Also Free users cap at 20 Problems, so "unlock via attempts on related problems" works with the recall route too; they are not blocked.
- Converged **[D10]**: the Library is available to every Plan. Templates and Patterns are already unlimited on Free (GLOSSARY: Free), so adoption never counts against any limit. Pro value stays "no Problem limit". Revisit only if usage data says otherwise (Open questions).

## 3. What the Library contains

**Launch set (candidates; the exact list is an editorial task in the spec).**

| Kind | Items |
| --- | --- |
| Template (about 20) | Hash map counting, Two pointers, Sliding window (fixed / variable), Binary search (on index / on answer), Monotonic stack, Prefix sum, Linked list reversal / fast-slow, Tree DFS, Tree BFS (level order), Heap top-K, Backtracking (subsets / permutations), Graph BFS/DFS on grid, Union-Find, Topological sort, Dijkstra, 1-D DP, 2-D DP (grid / LCS), Interval merge, Trie, Bit tricks |
| Pattern (about 25) | "How to recognise" rules: sorted input means two pointers or binary search; "contiguous subarray" means window or prefix sum; "K-th / top K" means heap; "all combinations" means backtracking; shortest path in unweighted graph means BFS; overlapping subproblems means DP; and common traps (off-by-one in binary search bounds, mutating while iterating, visited-set placement) |

The default Hash Map Template and Pattern from package B are **the same content** as the Library's Hash map item, marked as adopted with `library_item_id` set, so a new user's first items already link to the Library (no duplicate, no why note required for the default).

**Item shape.** Mirrors the user tables so adoption is a field-for-field copy: Template items carry signals, data structures, time/space complexity, variations, pitfalls, and 1 to 3 code examples; Pattern items carry rule, why, example, trap. Plus library-only fields: summary (teaser), topic (a name; matched to the user's topic by name or created), related problems (LeetCode numbers), version.

## 4. How it integrates

- **Templates / Patterns pages**: each page gets a quiet "Browse library" entry (header link, not a banner) and an empty-state line. Adopted items show a small "Library" mark and, until edited, the "untouched" mark. Each page's own search (Cmd/Ctrl+K, per round-2 feedback) searches the user's items only; the Library has its own search in its own page.
- **Tracker**: on a Problem whose LeetCode number matches an item's related problems, the problem sheet shows "Related library item: Sliding window" (a link to the Library entry, locked or not). This is the main discovery path and it is contextual, not promotional.
- **Graph**: an adopted copy is a normal Template/Pattern node. Adopting offers to link it to the Problems that triggered it (the unlock problems, pre-selected) using the existing `links` table. Nothing new in the graph model. Library items themselves are not graph nodes.
- **Topics**: the copy takes the user's topic by name (created if missing), so Patterns/Templates sections follow global topics like the rest of the app.
- **Dashboard**: no new widget in phase 1. Later: "Toolbox: N templates, M patterns, K in your own words" as one quiet line.
- **Demo**: the Demo user's log shows adopted items with real Why notes; the Library is browsable in Demo, adoption is disabled (read-only).
- **Data export / account deletion**: adopted copies are the user's rows and export/delete like any other. `library_*` tables hold no user data, except the adoption log (below) which cascades on user deletion.

## 5. Data model sketch

```
library_items            -- content, read-only to users (select only), seeded
  id uuid pk, slug text unique, kind ('template'|'pattern'),
  title text, summary text, topic text,
  body jsonb,            -- same fields as templates / patterns columns
  code jsonb,            -- [{title, language, code}] for templates
  related_leetcode int[],-- unlock + Tracker matching
  version int, published boolean, created_at, updated_at

library_adoptions        -- one row per adoption, the log + rate limit + metrics
  id uuid pk, user_id uuid -> auth.users on delete cascade,
  library_item_id uuid -> library_items, library_version int,
  entity_kind, entity_id uuid,   -- the copy; no FK (same convention as links)
  unlock_via ('attempt'|'recall'|'default'),
  recall_text text null, why_note text,
  created_at
  unique (user_id, library_item_id) where adopted copy still exists (app-level)

templates / patterns     -- add nullable columns
  library_item_id uuid null, library_version int null,
  why_note text null, touched_at timestamptz null  -- set on first user edit
```

Notes. RLS: `library_items` select for any authenticated user and for the Demo path, no write grant. `library_adoptions` own-rows only, written by a server action that checks Unlock and the 3-per-7-days limit in one transaction (a Postgres function, so it cannot be raced). `touched_at` null means "untouched". Migrations additive and idempotent; no change to existing rows beyond the new nullable columns. Library content is checked into the repo (e.g. markdown with front matter) and loaded by a seed step, so content changes are reviewed as PRs. Retiring an item sets `published = false`; existing copies are unaffected.

## 6. UX sketch

- **Library page** (`/library`, under the main nav as a quiet entry): two tabs, Templates and Patterns, grouped by the global topics, with its own Cmd/Ctrl+K fuzzy search. Cards: title, one-line summary, state chip (Not added / Unlocked / Added / Added, newer version).
- **Item page (locked)**: summary and "signals" teaser, the related problems with your status ("Not in your log", "Attempted 2x"), and two doors: "Log an attempt on [problem]" (opens the Tracker sheet) or "Try recalling it": a textarea "When would you use this? Answer from memory." On submit it unlocks and shows the full body next to your answer.
- **Item page (unlocked)**: full body, then the adopt panel: "Why are you adding this?" (required), "Link to your problems" (pre-selected), button "Add to my templates/patterns". Remaining weekly adoptions shown ("2 of 3 left this week").
- **After adoption**: lands in the editor on the copy, top banner "Make it yours: rewrite one section in your words." Tracker nudges later (see 4).
- **Calm tone**: no streaks, badges or confetti, in line with the Vercel-dashboard style reference. Tokens only (`check:tokens`).

## 7. Metrics

Primary (learning, not volume): share of adopted items **edited within 7 days** (target above 60%); share of adoptions via `attempt` vs `recall`; adopted items later linked to at least one Attempt'd Problem within 30 days. Guardrails: adoptions per active user per week (expect at most 1 to 2; a pile at the 3 cap signals blind import), recall text length distribution (spam such as "aaaa..."), library-to-signup funnel from Tracker hints. Secondary: Library page views per user, "newer version" views. Counted from `library_adoptions`; no extra tracking SDK.

## 8. Risks

| Risk | Mitigation |
| --- | --- |
| Users fake the gate (junk recall text, fake attempts) | Accepted: it is a nudge. Edit-rate metric reveals it; length floor on recall; pace limit caps damage |
| Friction hurts conversion/engagement | Browse stays free; recall route is about 30 seconds; Library is not on the onboarding critical path |
| Content quality/wrong claims | One author, PR review, version field, "newer version" notice |
| Licensing/copying accusations | D2: original wording, numbers+names only, no editorial text |
| Duplicates of user-made items (same name) | Unique `(user_id, name/title)` already exists: adoption offers "rename" or "already have: open it" |
| Library feels like a second app | Contextual entry from Tracker/Templates/Patterns; same components; no separate onboarding |
| Drift between default Hash Map item (package B) and the Library | Single content source: the default is seeded from the Library item |
| Scope creep to community content | Explicit out of scope (D3) |

## 9. Phased rollout

1. **Phase 1, foundation**: schema (library tables, new columns), content pipeline (repo markdown to seed), the Hash map item as the default via the same pipeline, Library page read-only (browse + search), Demo-safe.
2. **Phase 2, adoption**: Unlock (attempt + recall), Why note, copy action as one DB function, pace limit, editor "make it yours" banner, "untouched" marks, first about 10 items.
3. **Phase 3, integration**: Tracker "related library item" hint, auto-link to unlock problems, versioning notice and diff, rest of the launch set (about 45 items).
4. **Phase 4, tune**: metrics review, adjust limit/gates, dashboard toolbox line, optional "review this item" suggestion on related Attempts.

## 10. Build-order checklist

- [ ] Decide final launch item list and write items (content PRs, separate from code)
- [ ] Migration: `library_items`, `library_adoptions`, nullable columns on `templates`/`patterns`; RLS; tests in `test:db`
- [ ] Content pipeline: repo markdown to seed; validation test (shape, unique slug, LeetCode numbers exist in catalog)
- [ ] Default Hash map Template+Pattern seeded from the Library item (coordinate with package B)
- [ ] Library page: list, search (Cmd/Ctrl+K), item page (read-only)
- [ ] Unlock logic (attempt-matching by LeetCode number; recall text floor) as a pure, unit-tested module
- [ ] Adopt DB function: gate, rate limit, copy, adoption row, in one transaction; server action; Demo disabled
- [ ] Editor banner, `touched_at`, "untouched" marks on Templates/Patterns
- [ ] Tracker related-item hint; auto-link on adoption
- [ ] Versioning: "newer version" notice and read-only diff
- [ ] Metrics queries and a small internal view
- [ ] Docs: update `docs/design.md`, data export check

## 11. Open questions

1. Exact recall-prompt minimum (20 chars is a guess); is any typed answer enough, or should we show the body beside it and ask "what did you miss?" afterwards (stronger retrieval practice, more friction)?
2. Is 3 adoptions per 7 days right? Needs data; maybe higher for the first week.
3. Should unlocking via an Attempt require a solved or unsolved outcome (failing first is the best signal, but we should not reward failure)? Current lean: any Attempt counts.
4. Do we expose Library items publicly (SEO pages) later? That implies stable slugs and public RLS; deferred.
5. Language: Python only at launch; add Java/C++/TypeScript code examples later? Requires per-user language preference.
6. Who curates: owner only, or reviewed contributions? Out of scope for now (D3).
7. Pro angle without paywalling learning: e.g. "Library suggestions based on your weak topics" as a Pro extra.

## 12. Decision index

D1 small curated set (about 20 + 25). D2 first-party original content. D3 English, repo-sourced, no user submissions. D4 adopt = copy. D5 versioning informs, never auto-updates. D6 layered friction (browse free, Unlock, Why note, own-words nudge, pace limit, no bulk). D7 body hidden until unlocked. D8 3 adoptions per rolling 7 days, all Plans. D9 reuse existing review flow, no new scheduler. D10 all Plans, no Problem-limit interaction. Recorded as ADR 0005.
