---
slug: merge-intervals
kind: template
title: Merge Intervals
topic: Intervals
summary: Sort intervals by start, then fold each one into the last kept interval or start a new one.
related: [56, 57, 435, 252]
version: 1
---

## Signals

- A list of ranges: meetings, bookings, segments on a line
- "Merge / overlap / conflict / free time between ..."
- Once the ranges are in order, overlap only needs comparing neighbours
- The brute force compares every pair of ranges, O(n^2)

## Data structures

- The intervals sorted by start
- An output list whose last entry is the interval still growing

## Time

O(n log n) for the sort; O(n) to insert into a list that is already sorted.

## Space

O(n) for the output and the sorted copy.

## Variations

- Insert one interval into a sorted, disjoint list: copy the ones before, absorb the overlapping ones, copy the rest (Insert Interval)
- Any conflict at all: sort by start, compare each start with the previous end (Meeting Rooms)
- Fewest removals to leave no overlap: sort by end, keep each interval that starts at or after the last kept end (Non-overlapping Intervals)
- Most overlapping at once: sort the starts and the ends separately and sweep, or keep a heap of end times (Meeting Rooms II)

## Pitfalls

- Extend the end with `max`, not by replacing it: `[1, 10]` then `[2, 3]` must stay `[1, 10]`
- Decide whether touching ends (`[1, 2]` and `[2, 3]`) overlap: `<=` merges them, `<` keeps them apart
- Fewest removals: sort by end, not start; the interval that finishes first leaves the most room
- Append a new list, not the caller's interval, before extending it in place

## Code: Merge overlapping intervals

```python
def merge(intervals):
    merged = []
    for start, end in sorted(intervals):
        if merged and start <= merged[-1][1]:       # overlaps the last kept interval
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])             # a new list, safe to extend
    return merged
```

## Code: Insert into sorted, disjoint intervals

```python
def insert(intervals, new_interval):
    start, end = new_interval
    result, index = [], 0
    while index < len(intervals) and intervals[index][1] < start:
        result.append(intervals[index])             # ends before the new one starts
        index += 1
    while index < len(intervals) and intervals[index][0] <= end:
        start = min(start, intervals[index][0])     # overlaps: absorb it
        end = max(end, intervals[index][1])
        index += 1
    result.append([start, end])
    return result + intervals[index:]
```
