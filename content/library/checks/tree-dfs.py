import itertools
import random
from collections import deque


def random_tree(rng, size):
    if size == 0:
        return None
    left_size = rng.randint(0, size - 1)
    return TreeNode(
        rng.randint(0, 9),
        random_tree(rng, left_size),
        random_tree(rng, size - 1 - left_size),
    )


def edges(root):
    links = {}
    stack = [root] if root else []
    while stack:
        node = stack.pop()
        links.setdefault(id(node), [])
        for child in (node.left, node.right):
            if child:
                links[id(node)].append(id(child))
                links.setdefault(id(child), []).append(id(node))
                stack.append(child)
    return links


def brute_diameter(root):
    links = edges(root)
    best = 0
    for start in links:                     # farthest node from every start, by BFS
        dist = {start: 0}
        queue = deque([start])
        while queue:
            current = queue.popleft()
            for neighbor in links[current]:
                if neighbor not in dist:
                    dist[neighbor] = dist[current] + 1
                    queue.append(neighbor)
        best = max(best, max(dist.values()))
    return best


def brute_depth(root):
    depth, level = 0, [root] if root else []
    while level:
        depth += 1
        level = list(itertools.chain.from_iterable((node.left, node.right) for node in level))
        level = [node for node in level if node]
    return depth


#     1
#    / \
#   2   3
#  / \
# 4   5
tree = TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3))
assert max_depth(tree) == 3
assert diameter(tree) == 3                  # 4 -> 2 -> 1 -> 3
assert max_depth(None) == 0
assert diameter(None) == 0
assert max_depth(TreeNode(7)) == 1
assert diameter(TreeNode(7)) == 0
assert diameter(TreeNode(1, TreeNode(2))) == 1

# The longest path need not pass through the root.
deep = TreeNode(1, TreeNode(2, TreeNode(3, TreeNode(4, TreeNode(5))), TreeNode(6, None, TreeNode(7, None, TreeNode(8)))))
assert diameter(deep) == 6

rng = random.Random(31)
for _ in range(300):
    root = random_tree(rng, rng.randint(0, 12))
    assert max_depth(root) == brute_depth(root)
    assert diameter(root) == brute_diameter(root)
