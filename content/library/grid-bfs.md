---
slug: grid-bfs
kind: template
title: Grid BFS
topic: Graphs
summary: Breadth-first search on a grid gives the fewest steps, from one start or from many at once.
related: [200, 994, 695, 286]
version: 2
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
        cell, dist = queue.popleft()
        if cell == goal:
            return dist
        row, col = cell
        for row_step, col_step in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            next_cell = (row + row_step, col + col_step)
            next_row, next_col = next_cell
            if (
                0 <= next_row < rows
                and 0 <= next_col < cols
                and grid[next_row][next_col] == 0
                and next_cell not in seen
            ):
                seen.add(next_cell)
                queue.append((next_cell, dist + 1))
    return -1
```

## Code: Many sources at once (minutes until everything rots)

```python
from collections import deque

def minutes_to_rot(grid):
    rows, cols = len(grid), len(grid[0])
    queue = deque(
        (row, col) for row in range(rows) for col in range(cols) if grid[row][col] == 2
    )
    fresh = sum(line.count(1) for line in grid)
    minutes = 0
    while queue and fresh:
        for _ in range(len(queue)):         # one level of the queue is one minute
            row, col = queue.popleft()
            for row_step, col_step in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                next_row, next_col = row + row_step, col + col_step
                if 0 <= next_row < rows and 0 <= next_col < cols and grid[next_row][next_col] == 1:
                    grid[next_row][next_col] = 2
                    fresh -= 1
                    queue.append((next_row, next_col))
        minutes += 1
    return minutes if fresh == 0 else -1
```
