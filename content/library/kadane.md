---
slug: kadane
kind: template
title: Maximum Subarray (Kadane)
topic: Greedy
summary: Carry the best sum ending at the current index: extend the previous run or restart, keep the maximum.
related: [53, 152, 121, 134]
version: 1
---

## Signals

- "Largest sum (or product) of a contiguous subarray"
- Values can be negative, so a sliding window has no rule for when to shrink
- The best answer ending here depends only on the best answer ending one step earlier
- The brute force tries every start and end, O(n^2)

## Data structures

- Two numbers: the best run ending here and the best seen so far
- For products, a third: the smallest run ending here

## Time

O(n): one pass.

## Space

O(1).

## Variations

- Product instead of sum: track the largest and the smallest product ending here (Maximum Product Subarray)
- Best gain: the profit ending today is the price minus the lowest price so far (Best Time to Buy and Sell Stock)
- Restart where the running total goes negative; the last restart is the answer (Gas Station)
- Circular array: the larger of plain Kadane and the total minus the smallest subarray, unless every value is negative
- The subarray itself: remember the index where the current run restarted

## Pitfalls

- Start from `nums[0]`, not 0, or an all-negative input returns 0
- Products: compute the new largest and smallest from the same old pair (one tuple assignment), not one after the other
- Products: a negative value turns the smallest product into the largest, so keep both

## Code: Largest subarray sum

```python
def max_subarray(nums):
    best = current = nums[0]
    for value in nums[1:]:
        current = max(value, current + value)   # extend the run or restart here
        best = max(best, current)
    return best
```

## Code: Largest subarray product

```python
def max_product(nums):
    best = high = low = nums[0]
    for value in nums[1:]:
        candidates = (value, high * value, low * value)
        high, low = max(candidates), min(candidates)   # a negative swaps the roles
        best = max(best, high)
    return best
```
