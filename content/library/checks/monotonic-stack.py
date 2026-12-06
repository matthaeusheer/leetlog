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
        next((later - day for later in range(day + 1, len(temps)) if temps[later] > temps[day]), 0)
        for day in range(len(temps))
    ]
    assert daily_temperatures(temps) == brute
    bars = [rng.randint(0, 9) for _ in range(rng.randint(0, 9))]
    best = 0
    for start in range(len(bars)):
        for end in range(start, len(bars)):
            best = max(best, min(bars[start : end + 1]) * (end - start + 1))
    assert largest_rectangle(bars) == best
