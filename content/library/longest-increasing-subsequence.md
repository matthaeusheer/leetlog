---
slug: longest-increasing-subsequence
kind: template
title: Longest Increasing Subsequence
topic: 1-D DP
summary: Keep the smallest tail for every run length and place each value with a binary search over the tails.
related: [300]
version: 1
---

## Signals

- The longest chain whose values keep rising, picked in order but not necessarily adjacent
- Items that must nest or stack, each strictly smaller than the next
- "Fewest removals to make it sorted": the length minus the longest increasing run
- n is too large for O(n^2)

## Data structures

- `lengths[index]`: the longest run ending at that index (the O(n^2) form)
- `tails[size - 1]`: the smallest value that ends a run of that size; always sorted
- `bisect.bisect_left` (strict) or `bisect.bisect_right` (non-strict) on `tails`

## Time

O(n^2) for the table, O(n log n) with tails and binary search.

## Space

O(n) for either list.

## Variations

- Strictly increasing: `bisect_left`, so an equal value replaces a tail instead of extending
- Non-decreasing: `bisect_right`, so an equal value extends the run
- Count the longest runs, or rebuild one: the O(n^2) table plus a count or a parent index per position
- Two dimensions: sort by width ascending and height descending, then run it on the heights (Russian Doll Envelopes)

## Pitfalls

- `tails` is not a subsequence of `nums`, only its length is the answer
- The wrong bisect silently changes strict into non-strict
- Two dimensions: equal widths sorted with ascending heights let one envelope fit inside another of the same width

## Code: O(n^2), longest run ending at each index

```python
def lis_quadratic(nums):
    lengths = [1] * len(nums)               # lengths[right]: longest run ending at nums[right]
    for right in range(len(nums)):
        for left in range(right):
            if nums[left] < nums[right]:
                lengths[right] = max(lengths[right], lengths[left] + 1)
    return max(lengths, default=0)
```

## Code: O(n log n), smallest tails

```python
from bisect import bisect_left

def lis_length(nums):
    tails = []                              # tails[size - 1]: smallest end of a run of that size
    for num in nums:
        pos = bisect_left(tails, num)       # bisect_right for non-decreasing runs
        if pos == len(tails):
            tails.append(num)               # extends the longest run
        else:
            tails[pos] = num                # a smaller end for a run of size pos + 1
    return len(tails)
```
