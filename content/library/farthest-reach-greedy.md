---
slug: farthest-reach-greedy
kind: pattern
title: Track the farthest reach instead of every path
topic: Greedy
section: Choosing a technique
summary: When moves only extend how far you can get, keep the farthest point reachable so far.
related: [55, 45, 763]
version: 1
---

## Rule

If each position tells how far you can go from it, keep one number, the farthest index reachable so far, and update it as you walk. Which path got you there does not matter.

## Why

Every index up to the farthest reach is reachable, so one pass with O(1) space replaces a search over all paths.

## Example

Jump Game: fail when the current index passes the farthest reach. Jump Game II: count a jump each time you pass the end of the current reach. Partition Labels: cut when the index equals the farthest last occurrence seen.

## Trap

Greedy needs proof that the local choice is safe. If moves can cost different amounts or close off options, switch to dynamic programming or BFS.
