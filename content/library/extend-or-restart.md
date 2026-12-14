---
slug: extend-or-restart
kind: pattern
title: A best contiguous run means extend it or restart it
topic: Greedy
section: Choosing a technique
summary: For the best subarray sum, carry the best run ending here and drop it the moment it hurts.
related: [53, 152, 121]
version: 1
---

## Rule

If the question asks for the best sum (or profit) over a contiguous run, walk once and keep the best run that ends at the current element: extend it, or start over when the run so far is a loss.

## Why

A run with a negative total can only make anything after it worse, so dropping it loses nothing. One pass, O(n) time and O(1) space.

## Example

Maximum Subarray: `current = max(value, current + value)`. Best Time to Buy and Sell Stock: the same idea on daily price changes, or track the lowest price so far.

## Trap

Products do not behave like sums: a negative number can turn the worst run into the best. Maximum Product Subarray tracks both the largest and the smallest product ending here.
