import random

assert merge([[1, 3], [2, 6], [8, 10], [15, 18]]) == [[1, 6], [8, 10], [15, 18]]
assert merge([[1, 4], [4, 5]]) == [[1, 5]]               # touching ends merge
assert merge([[1, 10], [2, 3]]) == [[1, 10]]             # contained
assert merge([[5, 6], [1, 2]]) == [[1, 2], [5, 6]]       # unsorted input
assert merge([[1, 1]]) == [[1, 1]]
assert merge([]) == []
original = [[1, 3], [2, 4]]
merge(original)
assert original == [[1, 3], [2, 4]]                      # input untouched

assert insert([[1, 3], [6, 9]], [2, 5]) == [[1, 5], [6, 9]]
assert insert([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]) == [[1, 2], [3, 10], [12, 16]]
assert insert([], [5, 7]) == [[5, 7]]
assert insert([[1, 5]], [6, 8]) == [[1, 5], [6, 8]]
assert insert([[3, 5]], [0, 1]) == [[0, 1], [3, 5]]
assert insert([[1, 5]], [2, 3]) == [[1, 5]]


def brute_merge(intervals):
    covered = set()
    for start, end in intervals:
        covered.update(range(2 * start, 2 * end + 1))    # doubled, so a gap of one stays a gap
    runs = []
    for point in sorted(covered):
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return [[low // 2, high // 2] for low, high in runs]


rng = random.Random(29)
for _ in range(400):
    intervals = []
    for _ in range(rng.randint(0, 6)):
        start = rng.randint(0, 12)
        intervals.append([start, start + rng.randint(0, 4)])
    assert merge(intervals) == brute_merge(intervals), intervals
    disjoint = merge(intervals)
    start = rng.randint(0, 14)
    new_interval = [start, start + rng.randint(0, 4)]
    assert insert(disjoint, new_interval) == brute_merge(disjoint + [new_interval])
