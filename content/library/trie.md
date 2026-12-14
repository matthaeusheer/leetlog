---
slug: trie
kind: template
title: Trie
topic: Tries
summary: Store words as paths of characters in a tree of dicts; walk it letter by letter and check the end-of-word flag.
related: [208, 211, 212]
version: 1
---

## Signals

- Many lookups by prefix against one set of words
- Autocomplete, or "does any stored word start with ..."
- Searching a grid or a stream for many words at once (Word Search II)
- Matching words that contain a wildcard against a dictionary

## Data structures

- A node class holding a `children` dict (character to node) and an `is_word` flag
- One root node that stands for the empty prefix

## Time

O(L) per insert, search or prefix check, L the length of the word; a `.` can make a search visit the whole trie.

## Space

O(total characters inserted), one node per character at most.

## Variations

- Wildcard `.`: branch into every child at that position (Design Add and Search Words Data Structure)
- Many words in a grid: run the grid DFS and the trie walk together, stop when no child matches (Word Search II)
- Store the whole word, or a count, at the end node instead of a flag
- Prefix counts: add one to a counter on every node passed during insert

## Pitfalls

- `search` must check `is_word`: reaching the last letter only proves a prefix
- Wildcard: try every child with `any`, not only the first one that exists
- Word Search II: clear `is_word` once a word is found, or it is reported once per path

## Code: Insert, search and prefix check

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for char in word:
            node = node.children.setdefault(char, TrieNode())
        node.is_word = True                 # the end of a word, not only a prefix

    def _walk(self, text):
        node = self.root
        for char in text:
            node = node.children.get(char)
            if node is None:
                return None
        return node

    def search(self, word):
        node = self._walk(word)
        return node is not None and node.is_word     # a prefix alone is not a word

    def starts_with(self, prefix):
        return self._walk(prefix) is not None
```

## Code: Search with a `.` wildcard

```python
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

class WordDictionary:
    def __init__(self):
        self.root = TrieNode()

    def add_word(self, word):
        node = self.root
        for char in word:
            node = node.children.setdefault(char, TrieNode())
        node.is_word = True

    def search(self, word):
        def match(node, index):
            if index == len(word):
                return node.is_word
            if word[index] == ".":           # any letter: try every branch
                return any(match(child, index + 1) for child in node.children.values())
            child = node.children.get(word[index])
            return child is not None and match(child, index + 1)

        return match(self.root, 0)
```
