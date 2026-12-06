---
slug: count-ways-dp
kind: pattern
title: Counting ways or the best choice means dynamic programming
topic: 1-D DP
section: Choosing a technique
summary: If the same smaller question keeps coming back, answer each one once and build up from it.
related: [70, 198, 322, 139, 91]
version: 1
---

## Rule

If the question asks for the number of ways, or the best total, and the answer for `i` follows from answers to smaller positions, write the recurrence and fill a table from the smallest case up.

## Why

The plain recursion asks the same subquestion many times, exponential overall. Storing each answer once makes it states times choices, usually O(n) or O(n * m).

## Example

Climbing Stairs: ways to step `i` = ways to `i - 1` + ways to `i - 2`. House Robber: rob house `i` plus the best up to `i - 2`, or skip it. Coin Change: fewest coins for each amount up to the target.

## Trap

Define the state in words before coding ("best total using the first `i` houses"). Most wrong answers come from a vague state or a missing base case, not from the loop.
