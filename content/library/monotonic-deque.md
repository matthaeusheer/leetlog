---
slug: monotonic-deque
kind: template
title: Monotonic Deque
topic: Sliding Window
summary: Keep window indices in a deque with values decreasing, so the front is always the window maximum.
related: [239]
version: 1
---

## Signals

- The maximum or minimum of every window as it slides
- A sliding window whose validity depends on its largest or smallest value
- A heap would work but costs O(n log k), and old entries are hard to remove
- A DP state takes the best of the previous k states

## Data structures

- `collections.deque` of indices, values monotonic from front to back
- Pop from the back to drop dominated entries, from the front to drop expired ones

## Time

O(n): each index is pushed once and popped at most once.

## Space

O(k) for a window of size k; O(n) when the window has no fixed size.

## Variations

- Window minimum: keep values increasing instead
- Variable window bounded by max minus min: one decreasing and one increasing deque (Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit)
- A deque over prefix sums for the shortest subarray with a sum of at least k, negatives allowed (Shortest Subarray with Sum at Least K)
- DP over a window: each state adds the best of the last k states (Jump Game VI)

## Pitfalls

- Store indices, not values: the index tells when the front has left the window
- Drop the expired front before reading the answer
- Record only once the first full window exists (`right >= k - 1`)
- Back pops remove dominated entries, front pops remove expired ones: mixing the ends breaks the order

## Code: Maximum of every window of size k

```python
from collections import deque

def max_sliding_window(nums, k):
    window = deque()                          # indices, values decreasing
    result = []
    for right, value in enumerate(nums):
        while window and nums[window[-1]] <= value:
            window.pop()                      # older and not larger: never the max again
        window.append(right)
        if window[0] <= right - k:
            window.popleft()                  # fell out of the window
        if right >= k - 1:
            result.append(nums[window[0]])
    return result
```

## Code: Longest window with max minus min at most a limit

```python
from collections import deque

def longest_within_limit(nums, limit):
    highs, lows = deque(), deque()            # indices: values decreasing / increasing
    left = best = 0
    for right, value in enumerate(nums):
        while highs and nums[highs[-1]] <= value:
            highs.pop()
        highs.append(right)
        while lows and nums[lows[-1]] >= value:
            lows.pop()
        lows.append(right)
        while nums[highs[0]] - nums[lows[0]] > limit:
            left += 1                         # shrink, then drop fronts left behind
            if highs[0] < left:
                highs.popleft()
            if lows[0] < left:
                lows.popleft()
        best = max(best, right - left + 1)
    return best
```
