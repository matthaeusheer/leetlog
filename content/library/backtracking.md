---
slug: backtracking
kind: template
title: Backtracking
topic: Backtracking
summary: Build each answer one choice at a time: choose, recurse on what is left, undo, then try the next choice.
related: [78, 39, 46, 90, 40, 17]
version: 1
---

## Signals

- "All subsets / combinations / permutations / partitions"
- "Every way to ...", where the answer is the list of options, not their count
- Small inputs (n around 20 or less), so an exponential number of results is expected
- Each step makes a choice that can be undone (place, recurse, remove)

## Data structures

- `path`: the partial answer, appended to and popped from
- `result`: a list of copies of finished paths
- A `start` index (combinations) or a `used` list (permutations)

## Time

Exponential: O(n * 2^n) for subsets, O(n * n!) for permutations (each result costs an O(n) copy).

## Space

O(n) for the path and the recursion, not counting the output; combination sum goes as deep as target / smallest candidate.

## Variations

- Subsets: record at every call, loop from `start` (Subsets)
- Reuse allowed: recurse with the same `index` (Combination Sum)
- Each element at most once: recurse with `index + 1` (Combination Sum II)
- Order matters: loop over everything, skip what `used` marks (Permutations)
- Duplicate values: sort, then skip `nums[index] == nums[index - 1]` when `index > start` (Subsets II)

## Pitfalls

- Record `path[:]`, not `path`: the list keeps changing after it is stored
- Undo every choice on the way back (pop, unmark `used`), or later branches see stale state
- The duplicate skip tests `index > start`, not `index > 0`, or equal values picked at different depths are lost
- Reuse needs positive values: a zero candidate recurses forever

## Code: All subsets

```python
def subsets(nums):
    result, path = [], []

    def explore(start):
        result.append(path[:])              # every call is a subset
        for index in range(start, len(nums)):
            path.append(nums[index])        # choose
            explore(index + 1)              # explore: only later elements
            path.pop()                      # unchoose

    explore(0)
    return result
```

## Code: Combination sum (reuse allowed)

```python
def combination_sum(candidates, target):
    result, path = [], []

    def explore(start, remaining):
        if remaining == 0:
            result.append(path[:])
            return
        for index in range(start, len(candidates)):
            if candidates[index] <= remaining:
                path.append(candidates[index])
                explore(index, remaining - candidates[index])   # same index: reuse allowed
                path.pop()

    explore(0, target)
    return result
```

## Code: All permutations

```python
def permutations(nums):
    result, path, used = [], [], [False] * len(nums)

    def explore():
        if len(path) == len(nums):
            result.append(path[:])
            return
        for index, value in enumerate(nums):
            if not used[index]:             # order matters: any unused element may come next
                used[index] = True
                path.append(value)
                explore()
                path.pop()
                used[index] = False

    explore()
    return result
```
