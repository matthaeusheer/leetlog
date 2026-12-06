import itertools
import random

assert network_delay([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2) == 2
assert network_delay([[1, 2, 1]], 2, 1) == 1
assert network_delay([[1, 2, 1]], 2, 2) == -1            # node 1 is never reached
assert network_delay([], 1, 1) == 0
assert network_delay([[1, 2, 5], [1, 3, 1], [3, 2, 1]], 3, 1) == 2   # the first push is not final

flights = [[0, 1, 100], [1, 2, 100], [2, 3, 100], [0, 2, 500], [1, 3, 600]]
assert cheapest_within_stops(4, flights, 0, 3, 1) == 600
assert cheapest_within_stops(4, flights, 0, 3, 2) == 300
assert cheapest_within_stops(3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0) == 500
assert cheapest_within_stops(3, [[0, 1, 100]], 0, 2, 5) == -1
assert cheapest_within_stops(2, [], 0, 0, 0) == 0


# Brute force: every simple path (enough, since weights are not negative).
def path_costs(edges, source, target):
    adjacency = {}
    for (start, end), weight in edges.items():
        adjacency.setdefault(start, []).append((end, weight))
    found = []

    def walk(node, cost, used, visited):
        if node == target:
            found.append((cost, used))
        for neighbor, weight in adjacency.get(node, []):
            if neighbor not in visited:
                walk(neighbor, cost + weight, used + 1, visited | {neighbor})

    walk(source, 0, 0, {source})
    return found


rng = random.Random(17)
for _ in range(300):
    node_count = rng.randint(1, 5)
    edges = {}
    for start, end in itertools.permutations(range(node_count), 2):
        if rng.random() < 0.4:
            edges[(start, end)] = rng.randint(0, 9)
    source = rng.randrange(node_count)
    times = [[start + 1, end + 1, weight] for (start, end), weight in edges.items()]
    reach = [
        min((cost for cost, _ in path_costs(edges, source, target)), default=None)
        for target in range(node_count)
    ]
    assert network_delay(times, node_count, source + 1) == (-1 if None in reach else max(reach))
    target = rng.randrange(node_count)
    k = rng.randint(0, 3)
    flight_list = [[start, end, weight] for (start, end), weight in edges.items()]
    fits = [cost for cost, used in path_costs(edges, source, target) if used <= k + 1]
    assert cheapest_within_stops(node_count, flight_list, source, target, k) == min(fits, default=-1)
