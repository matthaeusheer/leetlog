import itertools
import random

assert course_order(2, [[1, 0]]) == [0, 1]
assert course_order(2, [[1, 0], [0, 1]]) == []                  # cycle
assert course_order(4, [[1, 0], [2, 0], [3, 1], [3, 2]]) in ([0, 1, 2, 3], [0, 2, 1, 3])
assert course_order(1, []) == [0]
assert course_order(3, []) == [0, 1, 2]                         # isolated nodes included
assert course_order(1, [[0, 0]]) == []                          # self-loop

assert topo_order_dfs(2, [[0, 1]]) == [0, 1]
assert topo_order_dfs(3, [[0, 1], [1, 2], [2, 0]]) == []
assert topo_order_dfs(1, [[0, 0]]) == []
assert topo_order_dfs(0, []) == []


def respects(order, node_count, edges):
    position = {node: index for index, node in enumerate(order)}
    return sorted(order) == list(range(node_count)) and all(
        position[source] < position[target] for source, target in edges
    )


def has_order(node_count, edges):
    return any(respects(list(order), node_count, edges) for order in itertools.permutations(range(node_count)))


rng = random.Random(83)
for _ in range(300):
    node_count = rng.randint(1, 6)
    edges = [
        [rng.randrange(node_count), rng.randrange(node_count)] for _ in range(rng.randint(0, 7))
    ]
    possible = has_order(node_count, edges)
    by_dfs = topo_order_dfs(node_count, edges)
    by_kahn = course_order(node_count, [[target, source] for source, target in edges])
    if possible:
        assert respects(by_dfs, node_count, edges)
        assert respects(by_kahn, node_count, edges)
    else:
        assert by_dfs == [] and by_kahn == []
