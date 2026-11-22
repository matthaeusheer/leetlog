# The knowledge graph: one generic `links` table

LeetLog connects four kinds of entities: problems, templates, patterns and topics. The handover sketched one join table per pair (`template_problems`, `insight_templates`, …). That works for a fixed set of relationships, but every new pair needs a migration, the queries and UI code are duplicated for each pair, and same-kind links (pattern↔pattern) need yet another table. LeetLog uses **one undirected `links` table** instead. Each row joins any two entities. A link has no direction, so a link from a pattern to a template *is* that template's backlink.

## Model

```mermaid
erDiagram
    links {
      uuid id
      uuid user_id
      entity_kind a_kind
      uuid a_id
      entity_kind b_kind
      uuid b_id
      timestamptz created_at
    }
    problems ||--o{ links : "a or b"
    templates ||--o{ links : "a or b"
    patterns ||--o{ links : "a or b"
    topics ||--o{ links : "a or b"
    problems }o--|| topics : "topic_id (implicit edge)"
    templates }o--|| topics : "topic_id (implicit edge)"
```

## How it works here

- **Normalized pairs**: a `before insert` trigger (`normalize_link`) swaps the ends so that `(a_kind, a_id) < (b_kind, b_id)`, compared byte-wise with `collate "C"`. A `check` constraint enforces the order, and `unique (user_id, a_kind, a_id, b_kind, b_id)` makes linking idempotent. `src/lib/links.ts` → `normalizeLink()` mirrors the same ordering in TypeScript.
- **No foreign keys** on `a_id`/`b_id`, because they point to different tables. Instead, `after delete` triggers on each entity table (`delete_entity_links('problem')`, …) remove dangling links.
- **Reading**: `src/features/links/queries.ts` → `loadLinks()` fetches rows where the entity is on either side and resolves the other side's title with one query per kind; `loadLinksByOwner()` does it for every template or pattern at once (cards and Editor). Ids are sent in batches of 100, because a few hundred uuids do not fit in one URL.
- **Writing**: `src/features/links/actions.ts` → `addLink` / `removeLink`. The UI uses `LinkPicker` (`src/components/ui/link-picker.tsx`) inside `EditableLinks`; an item that is not stored yet keeps its links in the form (`DraftLinks`) and stores them with it (`insertLinks`).
- **Implicit edges**: `problems.topic_id` and `templates.topic_id` stay real columns, because the tracker filters on them. The graph draws them as dashed edges.

## Time replay

The replay answers *when did this enter my head?*, not *when was this row inserted?* Seeded or imported rows all share one creation time, so timestamps are derived instead:

```mermaid
flowchart LR
    A["attempts.attempted_on<br/>(first per problem)"] --> P[problem.time]
    P -->|earliest linked attempt| K[template / pattern .time]
    K -->|unattempted problems inherit| U[problem.time]
    C[created_at] -.->|fallback if still undated| K
    T["topics: from the start"]
    P & K & U --> E["edge.time = max(both ends)"]
```

`src/features/graph/build.ts` anchors problems on their first attempt. It then propagates along explicit links for a few passes: templates and patterns take the earliest attempted problem they're linked to, and unattempted problems take the earliest template or pattern linking them. `created_at` is only a fallback. Topics exist from the first frame, and an edge appears once both of its ends exist. The force layout (`d3-force`) runs once on the *whole* graph, so nodes keep their positions while the slider moves: the replay grows in place instead of reshuffling.

## Drawing it: the color wheel

The graph view (`src/features/graph/graph-view.tsx`) lays the graph out as the design system's color wheel. All topics are pinned evenly on one ring in hue order, so neighbouring colors sit next to each other: arrays warm, trees green, graphs blue, DP violet, with the neutral topics (Python, Complexity, Interview) closing the circle. Every other node is pulled toward the topics it belongs to and takes the first one's color. Position and color therefore carry topic membership, so the implicit `topic_id` edges aren't drawn, and the only lines are explicit links. Topics are sized by their number of problems. Only problems you've attempted appear.

## Trade-offs

| | Typed join tables | Generic `links` |
|---|---|---|
| Referential integrity | Real FKs, `on delete cascade` | Triggers emulate it |
| New relationship kinds | Migration per pair | None |
| Same-kind links | Extra tables | Free |
| Backlinks query | One query per table | One query |
| Type safety in SQL | Strong | `entity_kind` enum + app checks |
| Typed metadata on an edge | Easy | Would need a `jsonb` column |

For a personal knowledge base, where the relationships are deliberately free-form, the generic table wins.

## Pitfalls

- Querying only `a_id = x` misses half the links. Always check both sides.
- Comparing pairs with the database's default collation can order UUIDs differently from JavaScript. That's why the comparison uses `collate "C"`.
- Never make a link from an entity to itself; `addLink` rejects it.

## References

- [PostgreSQL: Trigger functions](https://www.postgresql.org/docs/current/plpgsql-trigger.html)
- [PostgreSQL: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [PostgreSQL: Collation support](https://www.postgresql.org/docs/current/collation.html)
- [d3-force](https://d3js.org/d3-force)
- Karwin, *SQL Antipatterns*, ch. "Polymorphic Associations" (the trade-off this design accepts)
