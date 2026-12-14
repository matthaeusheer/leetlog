---
slug: knapsack
kind: template
title: Knapsack
topic: 1-D DP
summary: One table over capacities, updated item by item: loop downward to use each item once, upward to reuse it.
related: [416, 518, 494, 322]
version: 1
---

## Signals

- Pick a subset of items to hit or stay under a total (a sum, a weight, a budget)
- "Can these be split into two equal halves", "how many ways to make this amount"
- Each item is either used once (0/1) or as often as wanted (unbounded)
- The totals are small integers, so a table indexed by total fits

## Data structures

- A list indexed by capacity 0 to W: reachable (bool), number of ways, or best value
- A plain loop over items outside, capacities inside

## Time

O(n * W) for n items and target or capacity W.

## Space

O(W) for the single row.

## Variations

- 0/1, can it be reached: capacities downward, `reachable[total] |= reachable[total - num]` (Partition Equal Subset Sum)
- 0/1 with signs: shift the target to `(sum + target) / 2` and count subsets (Target Sum)
- Unbounded, count combinations: coins outside, amounts upward (Coin Change II)
- Unbounded, count ordered sequences: amounts outside, coins inside (Combination Sum IV)
- Unbounded, fewest items: `min` instead of a count (Coin Change)

## Pitfalls

- Direction decides reuse: an upward loop in a 0/1 problem reads a value this item already updated, so one item is counted twice
- Loop order decides what is counted: items outside counts each set once, totals outside counts every ordering
- Seed index 0 (`True` or 1 way): the empty set reaches total 0
- Check that a half or shifted target is a whole number before building the table

## Code: 0/1, each item once (equal-sum partition)

```python
def can_partition(nums):
    total = sum(nums)
    if total % 2:
        return False
    half = total // 2
    reachable = [True] + [False] * half     # reachable[subtotal]: some subset sums to it
    for num in nums:
        for subtotal in range(half, num - 1, -1):   # downward: this num is used at most once
            reachable[subtotal] = reachable[subtotal] or reachable[subtotal - num]
    return reachable[half]
```

## Code: Unbounded, count combinations (coin change ways)

```python
def coin_combinations(coins, amount):
    ways = [1] + [0] * amount               # ways[total]: coin sets that sum to total
    for coin in coins:                      # coins outside: each set counted once
        for total in range(coin, amount + 1):   # upward: the same coin can be reused
            ways[total] += ways[total - coin]
    return ways[amount]
```
