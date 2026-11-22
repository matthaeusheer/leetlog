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
    s = "".join(rng.choice("abcd") for _ in range(rng.randint(0, 10)))
    k = rng.randint(0, 3)
    brute = max(
        (j - i for i in range(len(s)) for j in range(i, len(s) + 1) if len(set(s[i:j])) <= k),
        default=0,
    )
    assert longest_at_most_k_distinct(s, k) == brute, (s, k)
    nums = [rng.randint(-5, 9) for _ in range(rng.randint(1, 9))]
    w = rng.randint(1, len(nums))
    assert max_sum_k(nums, w) == max(sum(nums[i : i + w]) for i in range(len(nums) - w + 1))
