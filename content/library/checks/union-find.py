import random

groups = UnionFind(5)
assert groups.union(0, 1) is True
assert groups.union(1, 2) is True
assert groups.union(0, 2) is False                   # already joined
assert groups.union(3, 4) is True
assert groups.components == 2
assert groups.find(2) == groups.find(0)
assert groups.find(3) != groups.find(0)
assert UnionFind(1).components == 1
assert UnionFind(0).components == 0

assert redundant_connection([[1, 2], [1, 3], [2, 3]]) == [2, 3]
assert redundant_connection([[1, 2], [2, 3], [3, 4], [1, 4], [1, 5]]) == [1, 4]
assert redundant_connection([]) == []


def reachable(node_count, edges, start):
    seen, stack = {start}, [start]
    while stack:
        node = stack.pop()
        for source, target in edges:
            for here, there in ((source, target), (target, source)):
                if here == node and there not in seen:
                    seen.add(there)
                    stack.append(there)
    return seen


rng = random.Random(67)
for _ in range(300):
    node_count = rng.randint(1, 8)
    edges = [(rng.randrange(node_count), rng.randrange(node_count)) for _ in range(rng.randint(0, 10))]
    groups = UnionFind(node_count)
    for source, target in edges:
        groups.union(source, target)
    labels = {frozenset(reachable(node_count, edges, node)) for node in range(node_count)}
    assert groups.components == len(labels)
    for first in range(node_count):
        for second in range(node_count):
            same = second in reachable(node_count, edges, first)
            assert (groups.find(first) == groups.find(second)) == same

    # A tree on 1..n plus one extra edge: the answer is the last edge whose removal leaves a tree.
    size = rng.randint(3, 8)
    tree = [(rng.randint(1, node - 1), node) for node in range(2, size + 1)]
    pairs = [(first, second) for first in range(1, size + 1) for second in range(first + 1, size + 1)]
    extra = rng.choice([pair for pair in pairs if pair not in tree])
    edges = tree + [extra]
    rng.shuffle(edges)
    expected = next(
        list(edge)
        for edge in reversed(edges)
        if len(reachable(size + 1, [other for other in edges if other != edge], 1)) == size
    )
    assert redundant_connection(edges) == expected
