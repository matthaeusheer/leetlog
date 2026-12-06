---
slug: two-sequences-dp-table
kind: pattern
title: Comparing two sequences means a table over their prefixes
topic: 2-D DP
section: Choosing a technique
summary: For matching, editing or interleaving two strings, answer every pair of prefixes in a 2-D table.
related: [1143, 72, 97, 115]
version: 1
---

## Rule

If the question compares or combines two sequences, let `dp[i][j]` answer it for the first `i` items of one and the first `j` of the other, and fill the table from the empty prefixes up.

## Why

Each cell depends only on its left, upper and upper-left neighbours, so the whole table is O(m * n), against an exponential number of ways to align the two.

## Example

Longest Common Subsequence: equal last characters extend the diagonal, otherwise take the better of dropping one. Edit Distance: the cheapest of insert, delete or replace.

## Trap

Size the table `(m + 1) x (n + 1)`: the extra row and column are the empty prefixes, and most off-by-one bugs come from leaving them out.
