maze = [
    [0, 0, 0],
    [1, 1, 0],
    [0, 0, 0],
]
assert shortest_path(maze, (0, 0), (2, 0)) == 6
assert shortest_path(maze, (0, 0), (0, 0)) == 0
assert shortest_path([[0, 1], [1, 0]], (0, 0), (1, 1)) == -1     # walled off

assert minutes_to_rot([[2, 1, 1], [1, 1, 0], [0, 1, 1]]) == 4
assert minutes_to_rot([[2, 1, 1], [0, 1, 1], [1, 0, 1]]) == -1   # a fresh one cannot be reached
assert minutes_to_rot([[0, 2]]) == 0
assert minutes_to_rot([[1]]) == -1

# The grid argument is changed in place by the second example: say so in the pitfalls.
grid = [[2, 1]]
minutes_to_rot(grid)
assert grid == [[2, 2]]
