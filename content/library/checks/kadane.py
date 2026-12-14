import math
import random

assert max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]) == 6
assert max_subarray([1]) == 1
assert max_subarray([-3, -1, -2]) == -1           # all negative: not 0
assert max_subarray([5, 4, -1, 7, 8]) == 23

assert max_product([2, 3, -2, 4]) == 6
assert max_product([-2, 0, -1]) == 0
assert max_product([-2, 3, -4]) == 24             # two negatives cancel
assert max_product([-2]) == -2
assert max_product([0, 2]) == 2

rng = random.Random(23)
for _ in range(400):
    nums = [rng.randint(-6, 6) for _ in range(rng.randint(1, 9))]
    spans = [
        (left, right) for left in range(len(nums)) for right in range(left + 1, len(nums) + 1)
    ]
    assert max_subarray(nums) == max(sum(nums[left:right]) for left, right in spans), nums
    assert max_product(nums) == max(math.prod(nums[left:right]) for left, right in spans), nums
