import itertools
import random

assert rob([1, 2, 3, 1]) == 4
assert rob([2, 7, 9, 3, 1]) == 12
assert rob([2, 1, 1, 2]) == 4                            # skipping two in a row can pay
assert rob([5]) == 5
assert rob([]) == 0

assert coin_change([1, 2, 5], 11) == 3
assert coin_change([2], 3) == -1
assert coin_change([1], 0) == 0
assert coin_change([1, 3, 4], 6) == 2                    # greedy would take 4 + 1 + 1
assert coin_change([], 5) == -1

rng = random.Random(23)
for _ in range(300):
    values = [rng.randint(0, 9) for _ in range(rng.randint(0, 8))]
    brute = max(
        sum(values[index] for index in chosen)
        for size in range(len(values) + 1)
        for chosen in itertools.combinations(range(len(values)), size)
        if all(later - earlier > 1 for earlier, later in zip(chosen, chosen[1:]))
    )
    assert rob(values) == brute
    coins = rng.sample(range(1, 8), rng.randint(1, 3))
    amount = rng.randint(0, 15)
    options = [
        count
        for count in range(amount + 1)
        for combo in itertools.combinations_with_replacement(coins, count)
        if sum(combo) == amount
    ]
    assert coin_change(coins, amount) == min(options, default=-1)
