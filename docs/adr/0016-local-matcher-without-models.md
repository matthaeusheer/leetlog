# Suggested links come from a local ranker, not a model

Status: accepted.

## Context

Linking Templates, Patterns, Topics and Problems is the point of LeetLog, and users should not have to know what to link. The owner asked for smart, fast, local matching without AI.

## Decision

A pure, deterministic hybrid ranker in the repo:

- a curated DSA concept lexicon (aliases → concepts → related concepts and Topics), with one hop of spreading;
- BM25 over title and text, stemmed;
- character trigrams for spelling variants;
- link-graph proximity (shared Problems and Topics) and a same-Topic boost.

It runs on the server over the user's own rows. A golden set of queries is tested in CI.

## Considered options

- **Embeddings in the browser (transformers.js).** Good on open language, but a model download of tens of MB, a cold start, opaque results, and still weak on DSA jargon ("post-order", "monotonic").
- **Hosted model API.** Not local, costs money, sends user notes out.
- **Postgres full-text only.** Fast, but no concepts: "recursion order" never finds DFS.

## Consequences

- Quality depends on the lexicon; new concepts are a code change with a golden test.
- Explainable and reproducible: the same text gives the same suggestions.
- No new infrastructure, no data leaves the server.
- How it works and how to add a concept: [docs/concepts/matcher.md](../concepts/matcher.md).
