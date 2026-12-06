import random

assert max_sliding_window([1, 3, -1, -3, 5, 3, 6, 7], 3) == [3, 3, 5, 5, 6, 7]
assert max_sliding_window([1], 1) == [1]
assert max_sliding_window([4, 2, 2, 1], 2) == [4, 2, 2]    # duplicates
assert max_sliding_window([9, 8, 7], 3) == [9]
assert max_sliding_window([], 2) == []

assert longest_within_limit([8, 2, 4, 7], 4) == 2
assert longest_within_limit([10, 1, 2, 4, 7, 2], 5) == 4
assert longest_within_limit([4, 2, 2, 2, 4, 4, 2, 2], 0) == 3
assert longest_within_limit([5], 0) == 1
assert longest_within_limit([], 3) == 0

rng = random.Random(41)
for _ in range(400):
    nums = [rng.randint(-5, 5) for _ in range(rng.randint(1, 10))]
    k = rng.randint(1, len(nums))
    brute = [max(nums[start : start + k]) for start in range(len(nums) - k + 1)]
    assert max_sliding_window(nums, k) == brute, (nums, k)
    limit = rng.randint(0, 6)
    best = 0
    for start in range(len(nums)):
        for stop in range(start + 1, len(nums) + 1):
            span = nums[start:stop]
            if max(span) - min(span) <= limit:
                best = max(best, stop - start)
    assert longest_within_limit(nums, limit) == best, (nums, limit)
