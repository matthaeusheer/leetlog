# Matcher

- Ranks the viewer's Topics, Templates, Patterns and Problems against the item being edited → [Suggested links](../../GLOSSARY.md). Why local, no model: [ADR 0016](../adr/0016-local-matcher-without-models.md).
- Code: `src/lib/matching/` (pure, deterministic). Server: `suggestLinks` in `src/features/links/actions.ts`. UI: `useSuggestions`.

```mermaid
flowchart LR
    editor["Editor / Problem details<br/>(title, text, Topics, links)"] -->|debounced 400 ms| action[suggestLinks]
    action -->|RLS: own rows, bounded| rows[(Topics, Templates,<br/>Patterns, Problems, links)]
    rows --> rank[rankMatches]
    action --> rank
    rank -->|top 5 per kind| picker["Picker: Suggested group"]
    rank -->|chipMatches| chips["Dashed chips (≤ 3)"]
```

## Signals

| Signal | Weight | What |
|---|---|---|
| Concepts | 0.5 | Lexicon hits → concept vector; one hop of spreading (×0.5 to related concepts, ×0.6 to Topics). Half cosine, half how much of the query the item covers. A Topic: how strongly the query reaches its node. Damped when the only evidence is weak words. |
| Words | 0.3 | BM25 over title (×3) and text: Markdown stripped, light stemming, stop words, hyphenated words whole (`level-order`). Share of what the query says. |
| Spelling | 0.05 | Title trigrams. Unknown query words borrow the closest known word (trigram Jaccard ≥ 0.45). |
| Graph | 0.1 | Jaccard of linked items (no Topics). |
| Topic | 0.08 | Shares a Topic. |

- Below 0.1: never suggested. Chip: ≥ 0.2 and ≥ half the best. Picker: ≥ 35% of the best.
- Left out: the item itself, its links, its Topics.
- Problems also map by LeetCode number → NeetCode Topic (`catalogProblem`).
- Renamed or respelled NeetCode Topics map by name (`TOPIC_ALIASES`, trigrams); custom Topics match by words.

| Input bound | Value |
|---|---|
| Candidates | 200 Topics, 500 Templates, 500 Patterns, 1000 Problems (most recently changed) |
| Text | title 300, text 20 000 characters |
| Links | 5000 |
| Cache | a user's candidates 20 s, item readings by content (5000) |
| Speed | 1000 candidates < 20 ms while typing (`rank.test.ts`); about 100 ms cold |

## Add a concept

1. `src/lib/matching/lexicon.ts`: an entry in `CONCEPTS`.

   | Field | Rule |
   |---|---|
   | `aliases` | Phrases that name it. Spaces, hyphens, joined spellings and plurals fold. |
   | `weak` | Generic words that only hint (`window`, `tree`). |
   | `related` | One hop only; keep it to the 2–5 nearest. |
   | `topics` | NeetCode Topic names (`TOPIC`), the main one first. |

2. A case in `golden.test.ts` (fixture in `golden-fixture.ts`) or `seed-golden.test.ts` (seeded knowledge): the query, the ids expected in the top 3, the ones expected first.
3. `pnpm test src/lib/matching`: precision@3 must stay ≥ 0.9, every case green.

- Two aliases with the same stems collide (`sorting` = `sort`): the first one wins for a concept.
- A phrase never starts or ends on a stop word (`in order to` is not in-order).
