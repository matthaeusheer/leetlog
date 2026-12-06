---
slug: tree-dfs
kind: template
title: Tree DFS
topic: Trees
summary: Ask each subtree for its answer and combine the two at the node; keep a separate best for paths that bend there.
related: [104, 543, 226, 110, 112, 124]
version: 1
---

## Signals

- The answer for a node follows from the answers of its two subtrees
- Height, depth, balance, size, or the longest or best path in the tree
- A value has to travel from the root down (running sum, largest so far)
- Two trees compared or changed node by node (Same Tree, Invert Binary Tree)

## Data structures

- The call stack (recursion), or an explicit list as a stack
- A `nonlocal` variable for an answer that is not the return value

## Time

O(n), n the number of nodes: each node is visited once.

## Space

O(h) for the recursion, h the height: log n when balanced, n when skewed.

## Variations

- Top-down: pass the state down as an argument (Path Sum, Count Good Nodes in Binary Tree)
- Bottom-up with a second answer kept outside (Diameter of Binary Tree, Binary Tree Maximum Path Sum)
- Return a sentinel such as -1 to stop early once a subtree fails (Balanced Binary Tree)
- Swap or compare the children at each node (Invert Binary Tree, Same Tree)

## Pitfalls

- The return for the parent (one branch) is not the value recorded at the node (both branches)
- Assigning `best` in the helper without `nonlocal` makes it a new local: `UnboundLocalError`
- Decide whether depth counts nodes or edges: the `None` base case sets it, off by one otherwise
- Python's recursion limit (about 1000) breaks on a skewed tree that deep: use an explicit stack

## Code: Maximum depth

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def max_depth(root):
    if not root:
        return 0                            # depth counts nodes: an empty tree has none
    return 1 + max(max_depth(root.left), max_depth(root.right))
```

## Code: Diameter with a running best

```python
def diameter(root):
    best = 0

    def height(node):
        nonlocal best
        if not node:
            return 0
        left, right = height(node.left), height(node.right)
        best = max(best, left + right)      # longest path bending here, in edges
        return 1 + max(left, right)         # the parent can extend only one side

    height(root)
    return best
```
