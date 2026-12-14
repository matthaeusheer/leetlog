import random

assert count_components(5, [[0, 1], [1, 2], [3, 4]]) == 2
assert count_components(5, [[0, 1], [1, 2], [2, 3], [3, 4]]) == 1
assert count_components(3, []) == 3                  # isolated nodes count
assert count_components(0, []) == 0
assert count_components(1, []) == 1

assert fewest_edges([[0, 1], [1, 2], [2, 3], [0, 3]], 0, 2) == 2
assert fewest_edges([[0, 1], [1, 2]], 2, 0) == 2      # undirected
assert fewest_edges([[0, 1]], 0, 0) == 0
assert fewest_edges([[0, 1], [2, 3]], 0, 3) == -1     # no route
assert fewest_edges([], "a", "b") == -1


def brute_components(node_count, edges):
    label = list(range(node_count))
    changed = True
    while changed:                                    # spread the smallest label until stable
        changed = False
        for source, target in edges:
            low = min(label[source], label[target])
            if label[source] != low or label[target] != low:
                label[source] = label[target] = low
                changed = True
    return len(set(label))


def brute_distance(node_count, edges, start, goal):
    inf = float("inf")
    dist = [[0 if row == col else inf for col in range(node_count)] for row in range(node_count)]
    for source, target in edges:
        if source != target:
            dist[source][target] = dist[target][source] = 1
    for middle in range(node_count):                  # Floyd-Warshall
        for row in range(node_count):
            for col in range(node_count):
                dist[row][col] = min(dist[row][col], dist[row][middle] + dist[middle][col])
    best = dist[start][goal]
    return -1 if best == inf else best


rng = random.Random(53)
for _ in range(300):
    node_count = rng.randint(1, 7)
    edges = [
        [rng.randrange(node_count), rng.randrange(node_count)] for _ in range(rng.randint(0, 8))
    ]
    assert count_components(node_count, edges) == brute_components(node_count, edges)
    start, goal = rng.randrange(node_count), rng.randrange(node_count)
    assert fewest_edges(edges, start, goal) == brute_distance(node_count, edges, start, goal)
