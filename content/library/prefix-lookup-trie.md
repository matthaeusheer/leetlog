---
slug: prefix-lookup-trie
kind: pattern
title: Many lookups by prefix mean a trie
topic: Tries
section: Choosing a technique
summary: When you search many words by their beginnings, share the prefixes in a tree of characters.
related: [208, 211, 212]
version: 1
---

## Rule

If you look up many words by prefix, or match characters against a dictionary while walking, store the words in a trie: one node per character, shared by every word with that prefix.

## Why

A lookup costs the length of the word, not the number of words, and a search can stop as soon as no stored word continues the current prefix.

## Example

Implement Trie: insert, search and starts-with. Word Search II: walk the grid and the trie together and abandon a path the trie does not continue.

## Trap

For exact matches only, a hash set is simpler and as fast. A trie pays off when prefixes, wildcards or early stopping matter.
