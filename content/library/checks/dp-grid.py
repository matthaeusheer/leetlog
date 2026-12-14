import functools
import math
import random

assert unique_paths(3, 7) == 28
assert unique_paths(3, 2) == 3
assert unique_paths(1, 1) == 1
assert unique_paths(1, 5) == 1
assert unique_paths(5, 1) == 1

assert min_path_sum([[1, 3, 1], [1, 5, 1], [4, 2, 1]]) == 7
assert min_path_sum([[1, 2, 3], [4, 5, 6]]) == 12
assert min_path_sum([[5]]) == 5
assert min_path_sum([[1, 2, 3]]) == 6
assert min_path_sum([[1], [2], [3]]) == 6

rng = random.Random(29)
for _ in range(300):
    rows, cols = rng.randint(1, 6), rng.randint(1, 6)
    assert unique_paths(rows, cols) == math.comb(rows + cols - 2, rows - 1)
    grid = [[rng.randint(0, 9) for _ in range(cols)] for _ in range(rows)]

    @functools.cache
    def cheapest(row, col):
        if row == rows - 1 and col == cols - 1:
            return grid[row][col]
        moves = []
        if row + 1 < rows:
            moves.append(cheapest(row + 1, col))
        if col + 1 < cols:
            moves.append(cheapest(row, col + 1))
        return grid[row][col] + min(moves)

    assert min_path_sum(grid) == cheapest(0, 0)
