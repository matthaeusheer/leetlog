# Library content is Markdown in the repo, released as a migration, and the body stays behind the Unlock

Status: accepted. Builds phases 1 and 2 of `docs/library-design.md`; ADR 0005 (copy on adopt, friction by design, D1 to D10) is unchanged and binding.

## Context

ADR 0005 decided what the Library is. Building it needed four more decisions: where the content lives and how it reaches production, how the default Hash Map items stay one thing with the Library, what a reader can see before the Unlock, and what the first set is. Production applies migrations only (`supabase db push`); `supabase/seed.sql` is local, and the demo reset runs `demo-seed.sql`.

## Decision

**Source and release.** Each item is a Markdown file with front matter in `content/library/<slug>.md` (format and style guide: `docs/library-curation.md`). `pnpm library:generate` renders every item as an idempotent upsert in a release migration, `supabase/migrations/<stamp>_library_content.sql`, and a test fails when the latest release differs from the Markdown. An item is replaced only by a higher `version`, so a release may repeat unchanged items, and the test also fails when an item's text changes without a version bump. A release is frozen by `content/library/releases.lock` (SHA-256 per release, written by the generator, which refuses to rewrite a locked release); a test fails when a release differs from its line or when a line already on origin/main changed (CI fetches full history), and a mutation test proves it. A content change adds a new release (`--new`). Content therefore reaches production by PR and `db push`, like schema.

**One source for the default knowledge.** The two items marked `default: true` (the Hash Map Template and the "Trade space for time with a hash map" Pattern) are copied by the same SQL function (`library_copy_item`) that Adoption uses. `seed_default_knowledge_for_user` now calls it instead of holding its own text, so the default and the Library cannot drift. The text is byte-for-byte what migration 20261205 inserted. The copies carry `library_item_id` like any adoption and are logged with `unlock_via = 'default'`, which the pace limit does not count. Accounts made before the Library are backfilled by migration 20261226000002, only for a Template or Pattern whose name and every text field still equal the default text (an edited copy is the user's and stays unlinked, so for that account adopting reports the name clash). Each backfilled row is logged as a default adoption. The default pair is not listed in the Library for an account that has it (it is in every account, so it would be noise); it stays at its own URL, and reappears if the copy is deleted. ADR 0003 stays true: the persona and demo seeds still get their defaults by calling the same function, and the drift test is unchanged.

**The body is behind the Unlock, in the database.** Users may select only the teaser columns of `library_items` (title, summary, topic, related problems, version). The body and code come from `library_item_body(slug)`, which answers only when the item is unlocked or already adopted. This deviates from the design in one way: the teaser is the one-line summary, not the Signals, because "when would you use this?" is the recall question and the page must not answer it. Writing is only through `library_record_recall` and `adopt_library_item` (SECURITY DEFINER, `search_path = ''`, `auth.uid()` checked inside, demo refused, execute revoked from public and anon, listed in `demo-readonly.test.ts`). `adopt_library_item` takes a per-user advisory lock, so two requests cannot both pass the 3-in-7-days check. The gate is still a nudge, not security: the Attempt route trusts the user's own log, as ADR 0005 accepts.

**Typed text.** The floors strip invisible characters (zero-width, no-break and similar) and collapse whitespace before counting (`library_clean` in SQL, `cleanText` in TypeScript, tested on the same cases). A recall needs 20 characters and three words of two or more characters. This stops padding tricks; it cannot tell nonsense words from real ones, by design.

**Links must not write.** `/tracker?add=<LeetCode number>` only opens the "Log attempt" picker with the number filled in; the person picks the problem there, and the Problem limit applies to that pick.

**Launch set.** Five new ideas, each a Template: Two Pointers, Sliding Window, Binary Search, Monotonic Stack, Grid BFS. Two of them also get the Pattern that says when to reach for them (a contiguous range with a rule means a sliding window; search on the answer when feasibility only flips once). Plus the Hash Map pair every new user already has: nine items in the catalog, seven listed for an account that has the pair. They are the most asked-for interview ideas, and each has Python that a test runs against small inputs and a brute force. The design's 20 plus 25 stay the target; content grows by PR, no code change.

**Launch set, amended (release 20270106000000).** 30 Templates and 20 Patterns, one per reusable idea across the NeetCode Topics; the test holds the counts. Code uses descriptive names (no single-letter variables).

**Placement and shape.** A sixth sidebar item, "Library" (`g l`), and "Browse the library" in the empty states of Templates and Patterns. No header link on those pages: one obvious way in, and the sidebar is it. One list grouped by Topic (not two tabs: nine items), using the Filter bar and the Section headers of Templates and Patterns. An item opens in the detail sheet over the list (`/library?item=<slug>`; `/library/<slug>` redirects there, as ADR 0007 does for Templates and Patterns), in the shell, order and labels of the Template and Pattern editors. It has two doors while locked (log an attempt on a related problem, or recall it) and the adopt fields with "Make it yours" once open. After adopting you land in the Editor on the copy with a "Make it yours" banner and the copy carries "From library, untouched" on its card until it is edited.

**Untouched** is set by the database: a trigger marks `touched_at` when a copy's text, Topic or code examples change, without moving `updated_at` for a bare mark (the Editor's version check compares it).

## Consequences

- A new item or a fix is a Markdown PR plus a generated migration, reviewed like code, with the examples run by CI (`python3` must exist on the runner).
- The Library page costs three small queries for the user's state; nothing is prefetched.
- "A newer version exists" is shown on the card and in the item's sheet (the copy's `library_version` is below the item's). The read-only diff of the design is not built.
- Retiring an item sets `published: false` with a version bump; copies are untouched, the item disappears from the Library.
- The recall rule (20 characters, 3 words) lives in the database and in `src/lib/library/unlock.ts`; a database test holds them to the same numbers.

## Alternatives rejected

- A seed step outside migrations (a script or `seed.sql`): production would never get the content, and a new sign-up could miss the default items.
- Keeping the default text in the sign-up function and copying it into the Library file: two sources, the drift the design warned about.
- Hiding the body only in the page: any signed-in user could read it from the API.
- All of ADR 0005's 45 items now: quality over count, and the pipeline is what had to be proven.
