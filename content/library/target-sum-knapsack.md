---
slug: target-sum-knapsack
kind: pattern
title: Choosing items to hit a total means knapsack
topic: 1-D DP
section: Choosing a technique
summary: When you pick some of the items to reach a target sum, build up the reachable totals one item at a time.
related: [416, 494, 518, 322]
version: 1
---

## Rule

If you choose a subset (or a multiset) of items to reach a target total, keep a table indexed by total and add one item at a time: a total is reachable if it was already, or if `total - item` was.

## Why

The table has one entry per total, so the work is items times target instead of 2^n subsets.

## Example

Partition Equal Subset Sum: can some values reach half the sum? Coin Change II: in how many ways can coins reach the amount?

## Trap

Loop direction decides reuse. Run totals downward when each item may be used once, upward when it may be reused. Put coins in the outer loop to count combinations, totals outside to count orderings.
