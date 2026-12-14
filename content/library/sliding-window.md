---
slug: sliding-window
kind: template
title: Sliding Window
topic: Sliding Window
summary: Keep a window over a contiguous range and move both ends forward, never back.
related: [3, 424, 567, 121, 76]
version: 2
---

## Signals

- "Longest / shortest / best contiguous subarray or substring such that ..."
- A fixed length k that slides along the input
- You can tell whether a range is valid from a few counts you update as it grows or shrinks
- The brute force checks every start and end, O(n^2)

## Data structures

- Two indices, `left` and `right`
- A counter, set or running sum describing what is inside the window

## Time

O(n): each index enters the window once and leaves once.

## Space

O(k) for the contents of the window, O(1) for a plain running sum.

## Variations

- Fixed size: add the new element, drop the one that fell out, record the result
- Longest valid window: grow `right`, shrink `left` while invalid, record after shrinking
- Shortest valid window: grow `right`, shrink `left` while still valid, record while valid
- "At most K distinct": the validity test is `len(counts) <= k`

## Pitfalls

- Record the answer at the right moment: after shrinking for "longest", inside the shrink loop for "shortest"
- Negative numbers break "grow means larger": use prefix sums and a hash map instead
- Remove a key from the counter when its count reaches zero, or `len(counts)` lies

## Code: Maximum sum of k consecutive elements

```python
def max_sum_k(nums, k):
    window = sum(nums[:k])
    best = window
    for right in range(k, len(nums)):
        window += nums[right] - nums[right - k]     # one in, one out
        best = max(best, window)
    return best
```

## Code: Longest substring with at most K distinct characters

```python
def longest_at_most_k_distinct(text, k):
    counts = {}
    left = best = 0
    for right, char in enumerate(text):
        counts[char] = counts.get(char, 0) + 1
        while len(counts) > k:              # invalid: shrink from the left
            counts[text[left]] -= 1
            if counts[text[left]] == 0:
                del counts[text[left]]
            left += 1
        best = max(best, right - left + 1)  # valid here: record after shrinking
    return best
```
