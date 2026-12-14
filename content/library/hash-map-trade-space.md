---
slug: hash-map-trade-space
kind: pattern
title: Trade space for time with a hash map
topic: Arrays & Hashing
section: Choosing a technique
summary: When the brute force keeps searching for "the other element", store what you have seen.
related: [1, 49, 347]
version: 2
default: true
---

## Rule

If the brute force re-scans the input to find "the other element", remember what you have seen in a hash map and look it up instead.

## Why

A lookup is O(1) on average, so a nested loop (O(n^2)) collapses into a single pass (O(n)).

## Example

Two Sum: store `value -> index`, then look up `target - value`. Group Anagrams: key = sorted letters.

## Trap

It costs O(n) memory. If the input is already sorted, two pointers does the same job in O(1) space.
