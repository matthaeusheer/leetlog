import random


def insert(root, value):
    if not root:
        return TreeNode(value)
    if value < root.val:
        root.left = insert(root.left, value)
    else:
        root.right = insert(root.right, value)
    return root


def build_bst(values):
    root = None
    for value in values:
        root = insert(root, value)
    return root


def in_order(root):
    return in_order(root.left) + [root.val] + in_order(root.right) if root else []


def path_to(root, value):
    path, node = [], root
    while node:
        path.append(node)
        if value == node.val:
            return path
        node = node.left if value < node.val else node.right
    return path


#       6
#      / \
#     2   8
#    / \ / \
#   0  4 7  9
#     / \
#    3   5
tree = build_bst([6, 2, 8, 0, 4, 7, 9, 3, 5])
assert [kth_smallest(tree, k) for k in range(1, 10)] == [0, 2, 3, 4, 5, 6, 7, 8, 9]
assert kth_smallest(tree, 10) is None
assert kth_smallest(None, 1) is None
assert is_valid_bst(tree)
assert lowest_common_ancestor(tree, 2, 8).val == 6
assert lowest_common_ancestor(tree, 2, 4).val == 2           # a node is its own ancestor
assert lowest_common_ancestor(tree, 3, 5).val == 4
assert lowest_common_ancestor(tree, 7, 7).val == 7

assert is_valid_bst(None)
assert is_valid_bst(TreeNode(1))
assert is_valid_bst(TreeNode(2, TreeNode(1), TreeNode(3)))
assert not is_valid_bst(TreeNode(5, TreeNode(1), TreeNode(4, TreeNode(3), TreeNode(6))))
# Each parent-child pair is fine, but 6 sits in the left subtree of 5.
assert not is_valid_bst(TreeNode(5, TreeNode(4, None, TreeNode(6)), TreeNode(7)))
assert not is_valid_bst(TreeNode(2, TreeNode(2)))           # duplicates are not allowed

rng = random.Random(53)
for _ in range(300):
    values = rng.sample(range(30), rng.randint(1, 12))
    root = build_bst(values)
    ordered = sorted(values)
    k = rng.randint(1, len(values))
    assert kth_smallest(root, k) == ordered[k - 1]
    assert is_valid_bst(root)
    first, second = rng.choice(values), rng.choice(values)
    common = [
        node
        for node, other in zip(path_to(root, first), path_to(root, second))
        if node is other
    ][-1]
    assert lowest_common_ancestor(root, first, second) is common
    # Swapping two different values breaks the order.
    if len(values) > 1:
        nodes, stack = [], [root]
        while stack:
            node = stack.pop()
            nodes.append(node)
            stack.extend(child for child in (node.left, node.right) if child)
        one, two = rng.sample(nodes, 2)
        one.val, two.val = two.val, one.val
        assert is_valid_bst(root) == (in_order(root) == sorted(in_order(root)))
