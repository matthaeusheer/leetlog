---
slug: dp-grid
kind: template
title: Grid DP
topic: 2-D DP
summary: Each cell's answer comes from the cell above and the cell to the left; roll one row to keep it small.
related: [62, 329, 97]
version: 1
---

## Signals

- A grid walked only right and down (or any moves that never return to a cell)
- "How many paths", "cheapest path" or "largest square" from one corner
- A cell's answer combines the answers of a few earlier neighbours
- The brute force enumerates every path, exponential in the grid size

## Data structures

- A table the size of the grid, or one row of length `cols` reused for every row
- The grid itself, overwritten in place, when the caller allows it

## Time

O(rows * cols): each cell is computed once from a constant number of neighbours.

## Space

O(cols) with one rolling row; O(rows * cols) for the full table.

## Variations

- Blocked cells: set their value to 0 paths (or infinity for a cost) and keep going (Unique Paths II)
- Cheapest path: `min(above, left) + cost` instead of a sum of ways (Minimum Path Sum)
- Moves that are not right and down: memoised DFS from every cell, computed in whatever order the recursion needs (Longest Increasing Path in a Matrix)
- Two strings in disguise: a cell (i, j) for prefixes of each, moving right or down by consuming one character (Interleaving String)

## Pitfalls

- First row and first column have only one neighbour: seed them, or pad with an extra row and column
- In a rolling row, `paths[col]` still holds the row above until it is overwritten, and `paths[col - 1]` already holds this row: update left to right
- A blocked cell in the first row or column also blocks every cell after it on that edge

## Code: Number of paths, one rolling row

```python
def unique_paths(rows, cols):
    paths = [1] * cols                      # top row: one way to reach each cell
    for _ in range(1, rows):
        for col in range(1, cols):
            paths[col] += paths[col - 1]    # from above (old value) plus from the left (new)
    return paths[-1]
```

## Code: Cheapest path from corner to corner

```python
def min_path_sum(grid):
    best = [float("inf")] * len(grid[0])
    best[0] = 0
    for row in grid:
        best[0] += row[0]                   # first column: reachable from above only
        for col in range(1, len(row)):
            best[col] = min(best[col], best[col - 1]) + row[col]
    return best[-1]
```
