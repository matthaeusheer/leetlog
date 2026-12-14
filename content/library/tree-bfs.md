---
slug: tree-bfs
kind: template
title: Tree BFS
topic: Trees
summary: Walk the tree with a queue, one level per outer loop, sized by the queue's length when the level starts.
related: [102, 199, 103, 111]
version: 1
---

## Signals

- "Per level", "level by level", "each row of the tree"
- What is seen from one side, or the first or last node of every level
- The shallowest node that meets a condition: BFS reaches it before any deeper one
- An order that depends on the level (zigzag, alternating)

## Data structures

- `collections.deque` as the queue
- A list per level, or one running value (sum, max, last node)

## Time

O(n), n the number of nodes: each is queued and popped once.

## Space

O(w), w the widest level: up to about n / 2 for the last level of a full tree.

## Variations

- Last node of each level (Binary Tree Right Side View)
- Reverse every other level before storing it (Binary Tree Zigzag Level Order Traversal)
- Stop at the first leaf: its level is the answer (Minimum Depth of Binary Tree)
- Fold each level into an average, sum or max instead of keeping the list

## Pitfalls

- Read `len(queue)` once before the inner loop: children added during it belong to the next level
- `list.pop(0)` is O(n) per pop: use `deque.popleft()`
- Skip `None` children when pushing, and return early for an empty tree
- Minimum depth: a node with one child is not a leaf; stopping there undercounts

## Code: Level order

```python
from collections import deque

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def level_order(root):
    if not root:
        return []
    levels, queue = [], deque([root])
    while queue:
        level = []
        for _ in range(len(queue)):         # exactly the nodes of this level
            node = queue.popleft()
            level.append(node.val)
            for child in (node.left, node.right):
                if child:
                    queue.append(child)
        levels.append(level)
    return levels
```

## Code: Right side view

```python
from collections import deque

def right_side_view(root):
    view, queue = [], deque([root] if root else [])
    while queue:
        view.append(queue[-1].val)          # the last queued node is the level's rightmost
        for _ in range(len(queue)):
            node = queue.popleft()
            for child in (node.left, node.right):
                if child:
                    queue.append(child)
    return view
```
