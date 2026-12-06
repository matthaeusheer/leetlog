import bisect
import random

assert lower_bound([1, 3, 3, 5], 3) == 1
assert lower_bound([1, 3, 3, 5], 4) == 3
assert lower_bound([1, 3, 3, 5], 0) == 0
assert lower_bound([1, 3, 3, 5], 9) == 4
assert lower_bound([], 1) == 0

assert min_eating_speed([3, 6, 7, 11], 8) == 4
assert min_eating_speed([30, 11, 23, 4, 20], 5) == 30
assert min_eating_speed([30, 11, 23, 4, 20], 6) == 23
assert min_eating_speed([5], 5) == 1

rng = random.Random(3)
for _ in range(300):
    nums = sorted(rng.randint(0, 9) for _ in range(rng.randint(0, 9)))
    target = rng.randint(-1, 10)
    assert lower_bound(nums, target) == bisect.bisect_left(nums, target)
    piles = [rng.randint(1, 30) for _ in range(rng.randint(1, 6))]
    hours = rng.randint(len(piles), len(piles) + 12)
    brute = next(
        speed
        for speed in range(1, max(piles) + 1)
        if sum(-(-pile // speed) for pile in piles) <= hours
    )
    assert min_eating_speed(piles, hours) == brute
