---
slug: monotonic-stack
kind: template
title: Monotonic Stack
topic: Stack
summary: A stack kept in sorted order answers "next bigger or smaller to the side" in one pass.
related: [739, 84, 853]
version: 2
---

## Signals

- For each element, find the next greater (or smaller) element to its right
- "How many days until ...", "how far back until ..."
- Areas or spans bounded by the nearest taller or shorter neighbour
- The brute force scans right from every index, O(n^2)

## Data structures

- A list used as a stack, usually of indices (so you can compute distances)
- An output array filled in as elements are popped

## Time

O(n): each element is pushed once and popped at most once.

## Space

O(n) for the stack.

## Variations

- Next greater to the right: keep the stack decreasing, pop while the new value beats the top
- Next smaller: flip the comparison
- Previous greater or smaller: read the top before pushing instead of when popping
- Histogram rectangles: pop taller bars and measure the width they could stretch over

## Pitfalls

- Store indices, not values, whenever the answer is a distance
- Decide strict or non-strict comparison on purpose: equal values change the answer
- Whatever is left on the stack at the end has no answer: keep the default, or flush with a sentinel

## Code: Days until a warmer temperature

```python
def daily_temperatures(temps):
    answer = [0] * len(temps)
    stack = []                              # indices, temperatures decreasing
    for day, temp in enumerate(temps):
        while stack and temps[stack[-1]] < temp:
            colder = stack.pop()
            answer[colder] = day - colder   # `day` is the next warmer day
        stack.append(day)
    return answer
```

## Code: Largest rectangle in a histogram

```python
def largest_rectangle(heights):
    best = 0
    stack = []                              # (leftmost start, height), heights increasing
    for index, bar in enumerate(heights + [0]):   # the 0 sentinel flushes the stack
        start = index
        while stack and stack[-1][1] >= bar:
            start, height = stack.pop()
            best = max(best, height * (index - start))
        stack.append((start, bar))          # the new bar can stretch left to `start`
    return best
```
