---
slug: grid-bfs
kind: template
title: Grid BFS
topic: Graphs
summary: Breadth-first search on a grid gives the fewest steps, from one start or from many at once.
related: [200, 994, 695, 286]
version: 1
---

## Signals

- A grid of cells with four (or eight) neighbours
- "Minimum number of steps / minutes / moves"
- Everything spreads outward at the same speed (rot, fire, flood)
- Counting or measuring connected regions

## Data structures

- `collections.deque` as the queue
- A `seen` set of cells (or the grid itself, marked in place)
- A tuple of direction offsets

## Time

O(rows * cols): each cell is queued at most once.

## Space

O(rows * cols) for the queue and the seen set.

## Variations

- One start, one goal: carry the distance in the queue
- Many starts at once (multi-source): queue them all first, then go level by level
- Counting regions: start a search from every unseen cell and count the starts
- Plain DFS (a stack or recursion) is enough when only reachability or area matters, not distance

## Pitfalls

- Mark a cell as seen when you push it, not when you pop it, or it is queued many times
- Check the bounds before indexing the grid
- In a multi-source search the distance is the queue level: process one whole level per step
- Copy the grid before marking it in place if the caller still needs it

## Code: Fewest steps from start to goal

```python
from collections import deque

def shortest_path(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    seen = {start}                          # marked on push
    queue = deque([(start, 0)])
    while queue:
        (r, c), dist = queue.popleft()
        if (r, c) == goal:
            return dist
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and (nr, nc) not in seen:
                seen.add((nr, nc))
                queue.append(((nr, nc), dist + 1))
    return -1
```

## Code: Many sources at once (minutes until everything rots)

```python
from collections import deque

def minutes_to_rot(grid):
    rows, cols = len(grid), len(grid[0])
    queue = deque((r, c) for r in range(rows) for c in range(cols) if grid[r][c] == 2)
    fresh = sum(row.count(1) for row in grid)
    minutes = 0
    while queue and fresh:
        for _ in range(len(queue)):         # one level of the queue is one minute
            r, c = queue.popleft()
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:
                    grid[nr][nc] = 2
                    fresh -= 1
                    queue.append((nr, nc))
        minutes += 1
    return minutes if fresh == 0 else -1
```
