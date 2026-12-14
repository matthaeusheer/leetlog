import random


def random_tree(rng, size):
    if size == 0:
        return None
    left_size = rng.randint(0, size - 1)
    return TreeNode(
        rng.randint(0, 9),
        random_tree(rng, left_size),
        random_tree(rng, size - 1 - left_size),
    )


def brute_levels(root):
    levels = []

    def visit(node, depth):                 # pre-order, left first, keeps order within a level
        if not node:
            return
        if depth == len(levels):
            levels.append([])
        levels[depth].append(node.val)
        visit(node.left, depth + 1)
        visit(node.right, depth + 1)

    visit(root, 0)
    return levels


#     3
#    / \
#   9   20
#      /  \
#     15   7
tree = TreeNode(3, TreeNode(9), TreeNode(20, TreeNode(15), TreeNode(7)))
assert level_order(tree) == [[3], [9, 20], [15, 7]]
assert right_side_view(tree) == [3, 20, 7]

# The right side shows a left node when the right subtree is shorter.
lopsided = TreeNode(1, TreeNode(2, None, TreeNode(5)), TreeNode(3))
assert right_side_view(lopsided) == [1, 3, 5]

assert level_order(None) == []
assert right_side_view(None) == []
assert level_order(TreeNode(4)) == [[4]]
assert right_side_view(TreeNode(4)) == [4]

rng = random.Random(41)
for _ in range(300):
    root = random_tree(rng, rng.randint(0, 12))
    expected = brute_levels(root)
    assert level_order(root) == expected
    assert right_side_view(root) == [level[-1] for level in expected]
