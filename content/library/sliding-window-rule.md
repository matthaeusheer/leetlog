---
slug: sliding-window-rule
kind: pattern
title: A contiguous range with a rule means a sliding window
topic: Sliding Window
section: Choosing a technique
summary: Best contiguous range plus a checkable rule: slide a window, never restart it.
related: [3, 424, 567, 76]
version: 1
---

## Rule

If the question asks for the best contiguous subarray or substring, and a range can be checked by updating a few counts as it grows or shrinks, slide a window: move `right` forward, and move `left` forward only to repair the rule.

## Why

Both ends only move forward, so every index is added once and removed once. That is O(n) where trying every range is O(n^2).

## Example

Longest Substring Without Repeating Characters: the window never holds a repeat. Minimum Window Substring: the window must cover every needed letter.

## Trap

It needs "bigger window, more of the thing". With negative numbers a longer range can have a smaller sum, shrinking no longer repairs anything, and you want prefix sums with a hash map instead.
