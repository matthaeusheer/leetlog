import math
import random

prefix = build_prefix([3, -2, 5, 1])
assert prefix == [0, 3, 1, 6, 7]
assert range_sum(prefix, 0, 3) == 7
assert range_sum(prefix, 1, 2) == 3
assert range_sum(prefix, 2, 2) == 5
assert build_prefix([]) == [0]

assert count_subarrays_with_sum([1, 1, 1], 2) == 2
assert count_subarrays_with_sum([1, 2, 3], 3) == 2
assert count_subarrays_with_sum([1, -1, 0], 0) == 3
assert count_subarrays_with_sum([], 0) == 0       # the empty subarray does not count
assert count_subarrays_with_sum([5], 5) == 1
assert count_subarrays_with_sum([5], 4) == 0

assert product_except_self([1, 2, 3, 4]) == [24, 12, 8, 6]
assert product_except_self([-1, 1, 0, -3, 3]) == [0, 0, 9, 0, 0]
assert product_except_self([0, 0]) == [0, 0]
assert product_except_self([7]) == [1]
assert product_except_self([]) == []

rng = random.Random(17)
for _ in range(300):
    nums = [rng.randint(-4, 4) for _ in range(rng.randint(0, 9))]
    prefix = build_prefix(nums)
    for left in range(len(nums)):
        for right in range(left, len(nums)):
            assert range_sum(prefix, left, right) == sum(nums[left : right + 1])
    target = rng.randint(-4, 4)
    brute = sum(
        1
        for left in range(len(nums))
        for right in range(left, len(nums))
        if sum(nums[left : right + 1]) == target
    )
    assert count_subarrays_with_sum(nums, target) == brute, (nums, target)
    expected = [math.prod(nums[:index] + nums[index + 1 :]) for index in range(len(nums))]
    assert product_except_self(nums) == expected, nums
