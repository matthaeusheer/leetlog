import itertools
import random


def canon(lists):
    return sorted(sorted(item) for item in lists)


assert canon(subsets([1, 2, 3])) == canon([[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]])
assert subsets([]) == [[]]
assert canon(subsets([0])) == [[], [0]]

assert canon(combination_sum([2, 3, 6, 7], 7)) == [[2, 2, 3], [7]]
assert canon(combination_sum([2, 3, 5], 8)) == [[2, 2, 2, 2], [2, 3, 3], [3, 5]]
assert combination_sum([2], 1) == []
assert combination_sum([3], 0) == [[]]

assert sorted(permutations([1, 2, 3])) == sorted(map(list, itertools.permutations([1, 2, 3])))
assert permutations([1]) == [[1]]
assert permutations([]) == [[]]


def brute_combination_sum(candidates, target):
    found = set()

    def grow(chosen, total):
        if total == target:
            found.add(tuple(sorted(chosen)))
            return
        for value in candidates:
            if total + value <= target and (not chosen or value >= chosen[-1]):
                grow(chosen + [value], total + value)

    grow([], 0)
    return sorted(list(combo) for combo in found)


rng = random.Random(41)
for _ in range(200):
    nums = rng.sample(range(1, 10), rng.randint(0, 5))
    expected = [list(combo) for size in range(len(nums) + 1) for combo in itertools.combinations(nums, size)]
    got = subsets(nums)
    assert len(got) == 2 ** len(nums)
    assert canon(got) == canon(expected)
    assert sorted(permutations(nums)) == sorted(map(list, itertools.permutations(nums)))
    candidates = rng.sample(range(1, 9), rng.randint(1, 4))
    target = rng.randint(1, 12)
    assert canon(combination_sum(candidates, target)) == brute_combination_sum(candidates, target)
