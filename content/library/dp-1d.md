---
slug: dp-1d
kind: template
title: 1-D Dynamic Programming
topic: 1-D DP
summary: Define the answer for a prefix or an amount, build it from smaller ones in order, keep only what the next step reads.
related: [70, 198, 746, 213, 322, 91]
version: 1
---

## Signals

- "Number of ways", "minimum cost" or "maximum total" over a sequence of choices
- Each step depends only on the last few steps, or on smaller amounts
- The brute-force recursion solves the same subproblem again and again
- A greedy choice fails on a small counterexample

## Data structures

- A list `best[i]` for the answer on the first `i` items, or for amount `i`
- Two rolling variables when step `i` reads only `i - 1` and `i - 2`

## Time

O(n) for a recurrence over n items; O(amount * len(coins)) for coin change.

## Space

O(1) with rolling variables; O(amount) for the table over amounts.

## Variations

- Ways to reach step i: `ways[i] = ways[i - 1] + ways[i - 2]` (Climbing Stairs)
- Take or skip with a gap: `best = max(skip, take + value)` (House Robber, Min Cost Climbing Stairs)
- Circular array: run the line version twice, without the first and without the last item (House Robber II)
- Ways to read a string: add `ways[i - 1]` for a valid one-character code, `ways[i - 2]` for a valid two-character one (Decode Ways)
- Top-down: write the recursion, add `@functools.cache`; same complexity, simpler to get right, deep recursion can hit the limit

## Pitfalls

- Write the state in words first ("best total using the first i houses"); most wrong recurrences come from a vague state
- Base cases: decide what the empty prefix or amount 0 is worth (`ways[0] = 1`, `fewest[0] = 0`)
- Fill in an order that computes every value before it is read
- Use infinity for "impossible" and map it to -1 only at the end; a 0 or -1 inside the table wins a `min`

## Code: Take or skip, two rolling variables (House Robber)

```python
def rob(values):
    prev, curr = 0, 0                       # best up to two houses back, up to one back
    for value in values:
        prev, curr = curr, max(curr, prev + value)   # skip this house, or take it
    return curr
```

## Code: Fewest coins for an amount

```python
def coin_change(coins, amount):
    fewest = [0] + [float("inf")] * amount  # fewest[total]: coins needed to pay total
    for total in range(1, amount + 1):
        for coin in coins:
            if coin <= total:
                fewest[total] = min(fewest[total], fewest[total - coin] + 1)
    return fewest[amount] if fewest[amount] != float("inf") else -1
```
