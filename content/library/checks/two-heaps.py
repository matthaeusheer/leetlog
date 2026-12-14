import itertools
import random
import statistics

finder = MedianFinder()
finder.add_num(1)
assert finder.find_median() == 1
finder.add_num(2)
assert finder.find_median() == 1.5
finder.add_num(3)
assert finder.find_median() == 2

finder = MedianFinder()
for num in [5, 15, 1, 3]:
    finder.add_num(num)
assert finder.find_median() == 4

finder = MedianFinder()
finder.add_num(-7)
assert finder.find_median() == -7

assert max_capital(2, 0, [1, 2, 3], [0, 1, 1]) == 4
assert max_capital(3, 0, [1, 2, 3], [0, 1, 2]) == 6
assert max_capital(1, 0, [5], [1]) == 0          # nothing affordable
assert max_capital(3, 10, [], []) == 10


def brute_capital(k, capital, profits, costs):
    best = capital
    for order in itertools.permutations(range(len(profits)), min(k, len(profits))):
        money = capital
        for project in order:
            if costs[project] > money:
                break
            money += profits[project]
            best = max(best, money)
    return best


rng = random.Random(29)
for _ in range(300):
    finder = MedianFinder()
    seen = []
    for _ in range(rng.randint(1, 12)):
        num = rng.randint(-9, 9)
        finder.add_num(num)
        seen.append(num)
        assert finder.find_median() == statistics.median(seen)
    size = rng.randint(0, 5)
    profits = [rng.randint(0, 6) for _ in range(size)]
    costs = [rng.randint(0, 8) for _ in range(size)]
    k = rng.randint(1, 4)
    start = rng.randint(0, 4)
    assert max_capital(k, start, profits, costs) == brute_capital(k, start, profits, costs)
