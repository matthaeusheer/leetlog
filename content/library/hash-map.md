---
slug: hash-map
kind: template
title: Hash Map
topic: Arrays & Hashing
summary: Remember what you have seen so a lookup replaces a second loop.
related: [1, 49, 217, 242, 347, 128]
version: 2
default: true
---

## Signals

- "Find a pair / complement / duplicate"
- Counting how often something occurs
- Grouping items by a canonical key
- The brute force re-scans the input for every element

## Data structures

- `dict` / `collections.Counter` / `defaultdict(list)`
- `set` when only membership matters

## Time

O(n): one pass, O(1) per lookup on average.

## Space

O(n) for the map.

## Variations

- Complement lookup: store `value -> index`, ask for `target - value` (Two Sum)
- Frequency count, then act on the counts (Top K Frequent Elements)
- Group by key (Group Anagrams)
- Prefix-sum map for "subarray with sum k"

## Pitfalls

- Insert **after** you look up, or an element pairs with itself
- Lists are unhashable: use a tuple or a string as the key
- Dict order is insertion order, not sorted

## Code: Two Sum: complement lookup

```python
def two_sum(nums, target):
    seen = {}                        # value -> index
    for index, value in enumerate(nums):
        if target - value in seen:   # look up before inserting
            return [seen[target - value], index]
        seen[value] = index
    return []
```
