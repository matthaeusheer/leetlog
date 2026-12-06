---
slug: top-k-heap
kind: pattern
title: K largest or k-th means a heap of size k
topic: Heap / Prio Queue
section: Choosing a technique
summary: For the k best or the k-th best, keep only k candidates in a heap rather than sorting everything.
related: [215, 347, 973, 703]
version: 1
---

## Rule

If the question asks for the k largest, smallest, closest or most frequent, or for the k-th of them, keep a heap of size k: push each element, pop whenever the heap grows past k.

## Why

Each push or pop costs O(log k), so the scan is O(n log k) instead of O(n log n) for a full sort, and it works on a stream that never ends.

## Example

Kth Largest Element in an Array: a min-heap of the k largest so far; its top is the answer. K Closest Points to Origin: the same with the distance as the key.

## Trap

Python's `heapq` is a min-heap. To keep the k largest, use a min-heap (the smallest of them sits on top, ready to be dropped); to keep the k smallest, push negated keys.
