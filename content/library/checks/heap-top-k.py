import random

assert kth_largest([3, 2, 1, 5, 6, 4], 2) == 5
assert kth_largest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4) == 4
assert kth_largest([7], 1) == 7
assert kth_largest([2, 2, 2], 3) == 2
assert kth_largest([-1, -5, -3], 1) == -1

assert k_closest([[1, 3], [-2, 2]], 1) == [[-2, 2]]
assert sorted(k_closest([[3, 3], [5, -1], [-2, 4]], 2)) == [[-2, 4], [3, 3]]
assert k_closest([[0, 0]], 1) == [[0, 0]]
assert k_closest([[1, 1], [2, 2]], 0) == []
assert k_closest([], 0) == []


def squared(point):
    return point[0] ** 2 + point[1] ** 2


rng = random.Random(17)
for _ in range(300):
    nums = [rng.randint(-9, 9) for _ in range(rng.randint(1, 10))]
    k = rng.randint(1, len(nums))
    assert kth_largest(nums, k) == sorted(nums, reverse=True)[k - 1]
    points = [[rng.randint(-5, 5), rng.randint(-5, 5)] for _ in range(rng.randint(0, 8))]
    k = rng.randint(0, len(points))
    got = k_closest(points, k)
    assert len(got) == k
    assert sorted(map(squared, got)) == sorted(map(squared, points))[:k]
