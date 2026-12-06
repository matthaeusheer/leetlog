---
slug: two-heaps
kind: template
title: Two Heaps
topic: Heap / Prio Queue
summary: Split the values into a max-heap of the lower half and a min-heap of the upper half; the median sits at the roots.
related: [295]
version: 1
---

## Signals

- A median (or another percentile) of values that keep arriving
- The answer sits on the boundary between a lower and an upper half
- Repeatedly take the best item among those that have become reachable (a budget, a time, a threshold)
- Re-sorting after every insert would cost O(n log n) each time

## Data structures

- `low`: max-heap of the lower half (negated values in `heapq`)
- `high`: min-heap of the upper half
- Sizes kept equal, or `low` one larger

## Time

O(log n) per insert and O(1) per median for n values so far; O(n log n) for the capital version with n projects.

## Space

O(n) for the two heaps.

## Variations

- Odd count: the root of `low`; even count: the average of both roots
- Another percentile: keep the sizes in that ratio instead of equal
- Moving window: drop values lazily, with a counter of pending removals checked at the roots (Sliding Window Median)
- Locked and available: items sorted by the threshold that unlocks them, a max-heap of the unlocked ones by value (IPO)

## Pitfalls

- Negate on the way into `low` and again on the way out; one missed sign corrupts the median
- Pushing straight into one half can break the order between halves: route each value through `low` and move its largest to `high`
- Rebalance after every insert, so the sizes never differ by more than one
- Average with `/ 2`, not `// 2`, or an even count loses its half

## Code: Running median

```python
import heapq

class MedianFinder:
    def __init__(self):
        self.low = []                       # max-heap of the lower half, negated
        self.high = []                      # min-heap of the upper half

    def add_num(self, num):
        heapq.heappush(self.low, -num)
        heapq.heappush(self.high, -heapq.heappop(self.low))       # largest of low moves up
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))   # low holds the extra one

    def find_median(self):
        if len(self.low) > len(self.high):
            return -self.low[0]
        return (-self.low[0] + self.high[0]) / 2
```

## Code: Best affordable project, k times (IPO)

```python
import heapq

def max_capital(k, capital, profits, costs):
    locked = sorted(zip(costs, profits))    # cheapest first
    available = []                          # max-heap of profits, negated
    index = 0
    for _ in range(k):
        while index < len(locked) and locked[index][0] <= capital:
            heapq.heappush(available, -locked[index][1])
            index += 1
        if not available:
            break                           # nothing affordable: more rounds cannot help
        capital -= heapq.heappop(available)  # popped value is the negated profit
    return capital
```
