---
slug: every-combination-backtracking
kind: pattern
title: Listing every combination means backtracking
topic: Backtracking
section: Choosing a technique
summary: When the answer is all subsets, orders or placements, build each one step by step and undo the step.
related: [78, 39, 46, 17, 51]
version: 1
---

## Rule

If the output is every subset, combination, permutation or valid placement, build one candidate a choice at a time: choose, recurse, then undo the choice before trying the next.

## Why

The answer itself is exponential, so no faster method exists. Backtracking reaches each candidate once, and a check before recursing prunes branches that cannot succeed.

## Example

Subsets: at each value, take it or skip it. Combination Sum: a start index stops the same combination appearing in another order. N-Queens: place a queen per row and skip attacked columns.

## Trap

If the question asks only for a count or the best value, enumerating everything is too slow: look for dynamic programming instead.
