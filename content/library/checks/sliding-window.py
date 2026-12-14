import random

assert max_sum_k([1, 4, 2, 10, 23, 3, 1, 0, 20], 4) == 39
assert max_sum_k([5], 1) == 5
assert max_sum_k([-3, -1, -2], 2) == -3

assert longest_at_most_k_distinct("eceba", 2) == 3
assert longest_at_most_k_distinct("aa", 1) == 2
assert longest_at_most_k_distinct("", 2) == 0
assert longest_at_most_k_distinct("abc", 0) == 0

# Against brute force on random inputs.
rng = random.Random(11)
for _ in range(300):
    text = "".join(rng.choice("abcd") for _ in range(rng.randint(0, 10)))
    k = rng.randint(0, 3)
    brute = max(
        (
            end - start
            for start in range(len(text))
            for end in range(start, len(text) + 1)
            if len(set(text[start:end])) <= k
        ),
        default=0,
    )
    assert longest_at_most_k_distinct(text, k) == brute, (text, k)
    nums = [rng.randint(-5, 9) for _ in range(rng.randint(1, 9))]
    width = rng.randint(1, len(nums))
    assert max_sum_k(nums, width) == max(
        sum(nums[start : start + width]) for start in range(len(nums) - width + 1)
    )
