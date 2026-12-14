---
slug: sorted-pair-two-pointers
kind: pattern
title: A sorted array and a pair means two pointers
topic: Two Pointers
section: Choosing a technique
summary: Sorted input and a pair to find: close in from both ends instead of testing every pair.
related: [167, 15, 11, 125]
version: 1
---

## Rule

If the input is sorted (or sorting it is affordable) and the question is about a pair, put one pointer at each end and move the one that a comparison proves cannot be part of the answer.

## Why

Every comparison rules out a whole row of pairs at once, so n^2 candidates shrink to one O(n) pass with O(1) extra space.

## Example

Two Sum II: the sum is too small, so move `left` up; too large, move `right` down. 3Sum: fix one value, then run the same scan on the rest.

## Trap

It relies on order. On unsorted input where the original indices matter, sorting loses them: use a hash map instead.
