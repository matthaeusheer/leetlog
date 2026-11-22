---
slug: two-pointers
kind: template
title: Two Pointers
topic: Two Pointers
summary: Walk two indices through sorted or mirrored data instead of testing every pair.
related: [167, 125, 15, 11]
version: 1
---

## Signals

- The input is sorted, or sorting it first is affordable
- You need a pair or triple that meets a condition (a sum, equal ends)
- A palindrome or mirror check that compares both ends
- The brute force tries every pair, O(n^2)

## Data structures

- Two indices, `lo` and `hi`, on one array or string
- Sometimes a read index and a write index moving the same way (in-place filtering)

## Time

O(n) for the scan, O(n log n) if you sort first.

## Space

O(1) extra.

## Variations

- Opposite ends: `lo = 0`, `hi = n - 1`, move one inward per step (pair sum, Container With Most Water)
- Same direction: a read index and a write index (drop duplicates in place)
- Fix one element, then run opposite ends on the rest (3Sum)

## Pitfalls

- Move the pointer that a rule proves safe: moving the other one can skip the answer
- Use `lo < hi` when the two must be different elements
- 3Sum: skip equal neighbours after fixing the first element, or the same triple repeats

## Code: Pair with a given sum in a sorted array

```python
def pair_sum_sorted(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        total = nums[lo] + nums[hi]
        if total == target:
            return [lo, hi]
        if total < target:
            lo += 1            # too small: only a larger left value can help
        else:
            hi -= 1            # too large: only a smaller right value can help
    return []
```

## Code: Container with the most water

```python
def max_water(heights):
    lo, hi, best = 0, len(heights) - 1, 0
    while lo < hi:
        best = max(best, (hi - lo) * min(heights[lo], heights[hi]))
        if heights[lo] < heights[hi]:
            lo += 1            # the shorter wall caps the area: keep the taller one
        else:
            hi -= 1
    return best
```
