import itertools
import random

assert pair_sum_sorted([2, 7, 11, 15], 9) == [0, 1]
assert pair_sum_sorted([2, 3, 4], 6) == [0, 2]
assert pair_sum_sorted([-1, 0], -1) == [0, 1]
assert pair_sum_sorted([1, 2, 3], 100) == []
assert pair_sum_sorted([5], 5) == []

assert max_water([1, 8, 6, 2, 5, 4, 8, 3, 7]) == 49
assert max_water([1, 1]) == 1
assert max_water([4]) == 0

# Against brute force on random inputs.
rng = random.Random(7)
for _ in range(300):
    nums = sorted(rng.randint(-5, 10) for _ in range(rng.randint(0, 8)))
    target = rng.randint(-5, 15)
    got = pair_sum_sorted(nums, target)
    exists = any(first + second == target for first, second in itertools.combinations(nums, 2))
    if exists:
        assert got and got[0] < got[1] and nums[got[0]] + nums[got[1]] == target
    else:
        assert got == []
    heights = [rng.randint(0, 9) for _ in range(rng.randint(0, 8))]
    brute = max(
        (
            (right - left) * min(heights[left], heights[right])
            for left, right in itertools.combinations(range(len(heights)), 2)
        ),
        default=0,
    )
    assert max_water(heights) == brute
