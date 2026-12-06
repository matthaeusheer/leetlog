import itertools
import random

for solve in (lis_quadratic, lis_length):
    assert solve([10, 9, 2, 5, 3, 7, 101, 18]) == 4
    assert solve([0, 1, 0, 3, 2, 3]) == 4
    assert solve([7, 7, 7, 7]) == 1                      # strictly increasing: equal values do not extend
    assert solve([5, 4, 3]) == 1
    assert solve([42]) == 1
    assert solve([]) == 0

rng = random.Random(41)
for _ in range(300):
    nums = [rng.randint(0, 6) for _ in range(rng.randint(0, 9))]
    brute = max(
        size
        for size in range(len(nums) + 1)
        for picked in itertools.combinations(nums, size)
        if all(earlier < later for earlier, later in zip(picked, picked[1:]))
    )
    assert lis_quadratic(nums) == brute
    assert lis_length(nums) == brute
