import itertools
import random

assert can_partition([1, 5, 11, 5]) is True
assert can_partition([1, 2, 3, 5]) is False
assert can_partition([2, 2]) is True
assert can_partition([1]) is False
assert can_partition([3, 3, 3, 4, 5]) is True
assert can_partition([]) is True                         # two empty halves

assert coin_combinations([1, 2, 5], 5) == 4
assert coin_combinations([2], 3) == 0
assert coin_combinations([10], 10) == 1
assert coin_combinations([1, 2], 0) == 1                 # the empty set
assert coin_combinations([], 3) == 0

rng = random.Random(37)
for _ in range(300):
    nums = [rng.randint(1, 9) for _ in range(rng.randint(0, 7))]
    brute = any(
        2 * sum(chosen) == sum(nums)
        for size in range(len(nums) + 1)
        for chosen in itertools.combinations(nums, size)
    )
    assert can_partition(nums) == brute
    coins = rng.sample(range(1, 7), rng.randint(1, 3))
    amount = rng.randint(0, 12)
    count = sum(
        1
        for size in range(amount + 1)
        for combo in itertools.combinations_with_replacement(coins, size)
        if sum(combo) == amount
    )
    assert coin_combinations(coins, amount) == count
