---
slug: binary-search
kind: template
title: Binary Search
topic: Binary Search
summary: Halve a range using a yes/no test that flips once, on an index or on an answer.
related: [704, 74, 875, 153, 33]
version: 1
---

## Signals

- Sorted array, or a rotated sorted array
- "Find the first / last index where ..."
- "Minimum value such that it is feasible", and feasibility never flips back as the value grows
- You need better than O(n)

## Data structures

- Two bounds, `lo` and `hi`, around the possible answers
- A feasibility test `ok(x)` when searching on the answer

## Time

O(log n) steps for n candidates; multiply by the cost of one test when searching on an answer.

## Space

O(1).

## Variations

- Lower bound: first index whose value is at least the target
- Exact match: take the lower bound, then check the value found
- Search on the answer: binary search over a range of numbers with a feasibility test (Koko Eating Bananas)
- Rotated array: compare the middle with an end to find the sorted half

## Pitfalls

- Pick one range convention (here the half-open `[lo, hi)`) and keep it everywhere
- Every branch must shrink the range, or the loop never ends
- `lo` and `hi` must enclose the answer to begin with: check the extremes
- Round the middle down toward `lo`, or a two-element range can stall

## Code: Lower bound

```python
def lower_bound(nums, target):
    """First index i with nums[i] >= target, or len(nums) when there is none."""
    lo, hi = 0, len(nums)            # the answer lies in [lo, hi]
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < target:
            lo = mid + 1             # mid is too small, and so is everything left of it
        else:
            hi = mid                 # mid may be the answer: keep it
    return lo
```

## Code: Search on the answer

```python
def min_eating_speed(piles, hours):
    """Slowest speed (items per hour) that clears every pile within `hours`."""
    def ok(speed):
        return sum(-(-pile // speed) for pile in piles) <= hours   # ceil division

    lo, hi = 1, max(piles)           # speed max(piles) always works
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid                 # feasible: try slower
        else:
            lo = mid + 1
    return lo
```
