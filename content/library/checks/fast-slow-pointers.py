import random


def build(values, loop_to=None):
    nodes = [ListNode(value) for value in values]
    for node, following in zip(nodes, nodes[1:]):
        node.next = following
    if nodes and loop_to is not None:
        nodes[-1].next = nodes[loop_to]
    return nodes


def brute_cycle_start(head):
    seen = set()
    node = head
    while node:
        if id(node) in seen:
            return node
        seen.add(id(node))
        node = node.next
    return None


nodes = build([3, 2, 0, -4], loop_to=1)
assert cycle_start(nodes[0]) is nodes[1]
nodes = build([1, 2], loop_to=0)
assert cycle_start(nodes[0]) is nodes[0]
nodes = build([1], loop_to=0)
assert cycle_start(nodes[0]) is nodes[0]                  # a node pointing to itself
assert cycle_start(build([1, 2, 3])[0]) is None
assert cycle_start(build([1])[0]) is None
assert cycle_start(None) is None

nodes = build([1, 2, 3, 4, 5])
assert middle_node(nodes[0]) is nodes[2]
nodes = build([1, 2, 3, 4, 5, 6])
assert middle_node(nodes[0]) is nodes[3]                  # second middle
nodes = build([7])
assert middle_node(nodes[0]) is nodes[0]
assert middle_node(None) is None

rng = random.Random(17)
for _ in range(300):
    size = rng.randint(0, 12)
    loop_to = rng.choice([None, rng.randint(0, size - 1)]) if size else None
    nodes = build([rng.randint(0, 3) for _ in range(size)], loop_to)
    head = nodes[0] if nodes else None
    assert cycle_start(head) is brute_cycle_start(head)
    if loop_to is None and nodes:
        assert middle_node(head) is nodes[size // 2]
