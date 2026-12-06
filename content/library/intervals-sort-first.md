---
slug: intervals-sort-first
kind: pattern
title: Overlapping intervals mean sorting first
topic: Intervals
section: Choosing a technique
summary: Sort intervals by start to merge them, or by end to keep as many as possible.
related: [56, 57, 435, 252, 253]
version: 1
---

## Rule

If the question is about overlapping ranges, sort them first. Sort by start to merge or detect overlaps; sort by end to keep the most intervals that do not overlap.

## Why

After sorting, an interval can only overlap the group built so far, so one pass decides everything: O(n log n) for the sort, O(n) after it.

## Example

Merge Intervals: sort by start and extend the last kept interval while the next one overlaps. Non-overlapping Intervals: sort by end and keep each interval that starts at or after the last kept end.

## Trap

Decide whether touching ends overlap (`[1, 2]` and `[2, 3]`): the problem says, and the choice is between `<` and `<=`. Counting rooms in use at once (Meeting Rooms II) needs a heap of end times or sorted start and end lists.
