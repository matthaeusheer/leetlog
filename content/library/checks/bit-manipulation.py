import itertools
import random

assert single_number([2, 2, 1]) == 1
assert single_number([4, 1, 2, 1, 2]) == 4
assert single_number([-3, 7, 7]) == -3
assert single_number([9]) == 9

assert count_bits(5) == [0, 1, 1, 2, 1, 2]
assert count_bits(0) == [0]
assert count_bits(8)[8] == 1

assert subsets([]) == [[]]
assert subsets(["x"]) == [[], ["x"]]
assert subsets([1, 2, 3]) == [[], [1], [2], [1, 2], [3], [1, 3], [2, 3], [1, 2, 3]]

rng = random.Random(37)
for _ in range(300):
    pairs = [rng.randint(-50, 50) for _ in range(rng.randint(0, 6))]
    lone = rng.randint(-50, 50)
    nums = pairs + pairs + [lone]
    rng.shuffle(nums)
    assert single_number(nums) == lone
    limit = rng.randint(0, 300)
    assert count_bits(limit) == [bin(value).count("1") for value in range(limit + 1)]

for length in range(6):
    items = list(range(length))
    expected = sorted(
        list(combo) for size in range(length + 1) for combo in itertools.combinations(items, size)
    )
    got = subsets(items)
    assert len(got) == 2**length
    assert sorted(got) == expected
