import random

assert daily_temperatures([73, 74, 75, 71, 69, 72, 76, 73]) == [1, 1, 4, 2, 1, 1, 0, 0]
assert daily_temperatures([30, 40, 50, 60]) == [1, 1, 1, 0]
assert daily_temperatures([30, 30, 30]) == [0, 0, 0]      # equal is not warmer
assert daily_temperatures([]) == []

assert largest_rectangle([2, 1, 5, 6, 2, 3]) == 10
assert largest_rectangle([2, 4]) == 4
assert largest_rectangle([1, 1, 1, 1]) == 4
assert largest_rectangle([]) == 0

rng = random.Random(5)
for _ in range(300):
    temps = [rng.randint(1, 9) for _ in range(rng.randint(0, 9))]
    brute = [
        next((j - i for j in range(i + 1, len(temps)) if temps[j] > temps[i]), 0)
        for i in range(len(temps))
    ]
    assert daily_temperatures(temps) == brute
    bars = [rng.randint(0, 9) for _ in range(rng.randint(0, 9))]
    best = 0
    for i in range(len(bars)):
        for j in range(i, len(bars)):
            best = max(best, min(bars[i : j + 1]) * (j - i + 1))
    assert largest_rectangle(bars) == best
