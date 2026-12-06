---
slug: matrix-traversal
kind: template
title: Matrix Traversal
topic: Math & Geometry
summary: Walk a matrix by moving explicit bounds or index maps: spiral with four shrinking edges, rotate by transpose and flip.
related: [54, 48, 73]
version: 1
---

## Signals

- Visit the cells of a matrix in a fixed geometric order (spiral, layer by layer, diagonal)
- Rotate, flip or transpose a matrix, often in place
- The work is index arithmetic, not a search: no queue, no visited set

## Data structures

- Four bounds, `top`, `bottom`, `left`, `right`, for layer walks
- The matrix itself, edited in place by swapping cells

## Time

O(rows * cols): each cell is visited a constant number of times.

## Space

O(1) extra besides the output list.

## Variations

- Fill a matrix in spiral order: the same four bounds, writing a counter instead of reading (Spiral Matrix II)
- Rotate counter-clockwise: transpose, then reverse each column (or reverse each row first, then transpose)
- Mark rows and columns to clear in the first row and column instead of extra sets (Set Matrix Zeroes)
- Diagonals: cells on one diagonal share `row - col`, on one anti-diagonal `row + col`

## Pitfalls

- Spiral: after the top row and the right column, check the bounds again, or a single remaining row or column is read twice
- Transpose: start the inner loop at `row + 1`, or every pair is swapped twice and nothing changes
- Non-square matrix: rows and columns differ, so never reuse one size for both
- `matrix[0]` on an empty matrix raises: guard it first

## Code: Spiral order

```python
def spiral_order(matrix):
    if not matrix:
        return []
    result = []
    top, bottom, left, right = 0, len(matrix) - 1, 0, len(matrix[0]) - 1
    while top <= bottom and left <= right:
        result.extend(matrix[top][col] for col in range(left, right + 1))
        top += 1
        result.extend(matrix[row][right] for row in range(top, bottom + 1))
        right -= 1
        if top <= bottom:                   # a row is left: walk it backwards
            result.extend(matrix[bottom][col] for col in range(right, left - 1, -1))
            bottom -= 1
        if left <= right:                   # a column is left: walk it upwards
            result.extend(matrix[row][left] for row in range(bottom, top - 1, -1))
            left += 1
    return result
```

## Code: Rotate a square matrix 90 degrees clockwise, in place

```python
def rotate(matrix):
    size = len(matrix)
    for row in range(size):
        for col in range(row + 1, size):    # upper triangle only, or swaps undo each other
            matrix[row][col], matrix[col][row] = matrix[col][row], matrix[row][col]
    for line in matrix:
        line.reverse()                      # transpose + mirror = clockwise turn
```
