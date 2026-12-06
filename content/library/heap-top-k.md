---
slug: heap-top-k
kind: template
title: Top K with a Heap
topic: Heap / Prio Queue
summary: Keep a heap of size k whose root is the weakest of the best k; push each value, pop when it grows past k.
related: [215, 347, 973, 703]
version: 1
---

## Signals

- "The k largest / smallest / most frequent / closest"
- "The k-th largest" without needing the rest in order
- A stream where the top k must stay current as values arrive
- Only k of the n values matter, so sorting all of them is wasted work

## Data structures

- A list kept as a heap with `heapq`: `heap[0]` is always the smallest
- A `Counter` first when ranking by frequency

## Time

O(n log k) for n values: each push and pop works on a heap of at most k + 1 items.

## Space

O(k) for the heap, plus O(n) for the counter when ranking by frequency.

## Variations

- K-th largest: after the scan, the root of the size-k min-heap is the answer (Kth Largest Element in an Array)
- Most frequent: count first, then keep the k best `(count, value)` pairs (Top K Frequent Elements)
- K smallest or closest: a max-heap of size k, built from negated keys (K Closest Points to Origin)
- Stream: keep the heap between calls and trim it to k after each add (Kth Largest Element in a Stream)
- Quickselect: O(n) on average when only the k-th value is needed, O(n^2) in the worst case

## Pitfalls

- `heapq` is a min-heap only: for a max-heap push negated keys, and negate again when reading
- Keep the opposite heap (a min-heap for the k largest, a max-heap for the k smallest), so the root is the one to evict
- Tuples with equal keys compare their next field: push `(key, index)`, not `(key, obj)`, when the objects cannot be compared

## Code: K-th largest value

```python
import heapq

def kth_largest(nums, k):
    heap = []                               # min-heap of the k largest so far
    for value in nums:
        heapq.heappush(heap, value)
        if len(heap) > k:
            heapq.heappop(heap)             # the smallest cannot be in the top k
    return heap[0]
```

## Code: K closest points to the origin

```python
import heapq

def k_closest(points, k):
    heap = []                               # max-heap by distance: keys negated
    for index, (px, py) in enumerate(points):
        dist = px * px + py * py            # squared: same order, no square root
        heapq.heappush(heap, (-dist, index))
        if len(heap) > k:
            heapq.heappop(heap)             # drops the farthest of the k + 1
    return [points[index] for _, index in heap]
```
