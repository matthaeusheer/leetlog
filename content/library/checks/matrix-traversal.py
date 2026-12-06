import random

assert spiral_order([[1, 2, 3], [4, 5, 6], [7, 8, 9]]) == [1, 2, 3, 6, 9, 8, 7, 4, 5]
assert spiral_order([[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]) == [
    1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7,
]
assert spiral_order([[1, 2, 3]]) == [1, 2, 3]            # one row
assert spiral_order([[1], [2], [3]]) == [1, 2, 3]        # one column
assert spiral_order([[7]]) == [7]
assert spiral_order([]) == []

square = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]
assert rotate(square) is None
assert square == [[7, 4, 1], [8, 5, 2], [9, 6, 3]]
single = [[1]]
rotate(single)
assert single == [[1]]
empty = []
rotate(empty)
assert empty == []


def brute_spiral(matrix):
    rows, cols = len(matrix), len(matrix[0])
    seen, result = set(), []
    row = col = heading = 0
    steps = ((0, 1), (1, 0), (0, -1), (-1, 0))
    for _ in range(rows * cols):
        result.append(matrix[row][col])
        seen.add((row, col))
        next_row, next_col = row + steps[heading][0], col + steps[heading][1]
        if not (0 <= next_row < rows and 0 <= next_col < cols) or (next_row, next_col) in seen:
            heading = (heading + 1) % 4             # blocked: turn right
            next_row, next_col = row + steps[heading][0], col + steps[heading][1]
        row, col = next_row, next_col
    return result


rng = random.Random(31)
for _ in range(300):
    rows, cols = rng.randint(1, 6), rng.randint(1, 6)
    matrix = [[rng.randint(0, 99) for _ in range(cols)] for _ in range(rows)]
    assert spiral_order(matrix) == brute_spiral(matrix), matrix
    size = rng.randint(1, 6)
    square = [[rng.randint(0, 99) for _ in range(size)] for _ in range(size)]
    expected = [list(line) for line in zip(*square[::-1])]
    rotate(square)
    assert square == expected
