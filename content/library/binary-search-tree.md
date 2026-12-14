---
slug: binary-search-tree
kind: template
title: Binary Search Tree
topic: Trees
summary: Use left < node < right: an in-order walk reads the values sorted, and one comparison picks the side to go down.
related: [98, 230, 235, 501]
version: 1
---

## Signals

- The tree is a BST: everything left is smaller, everything right is larger
- Sorted order, the k-th smallest, or a value's neighbours in order
- Search, insert or a common ancestor that one comparison per node can steer
- Checking that a tree really is a BST

## Data structures

- A list as a stack for the iterative in-order walk
- A `(low, high)` pair of bounds passed down the recursion

## Time

O(h + k) for the k-th smallest, O(n) to validate, O(h) for the ancestor walk; h the height, n the nodes.

## Space

O(h) for the stack or the recursion, O(1) for the ancestor walk.

## Variations

- In-order with a `prev` value: each value must beat the last one (Validate Binary Search Tree)
- Count runs of equal values during an in-order walk (Find Mode in Binary Search Tree)
- Search and insert follow one path down, like the ancestor walk
- Common ancestor in a plain binary tree: no order to steer by, so a full DFS instead

## Pitfalls

- Comparing a node only with its children misses a deeper node on the wrong side: pass the bounds down
- `<` or `<=` decides whether duplicates are allowed: match the problem's definition
- Start the bounds at `-math.inf` and `math.inf`, not 0 or a sentinel a node value can equal
- O(h) is O(log n) only when balanced; a skewed BST is a linked list and every walk is O(n)

## Code: K-th smallest with an in-order stack

```python
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def kth_smallest(root, k):
    stack, node = [], root
    while stack or node:
        while node:                         # go as far left as possible
            stack.append(node)
            node = node.left
        node = stack.pop()                  # the next value in sorted order
        k -= 1
        if k == 0:
            return node.val
        node = node.right
    return None                             # fewer than k nodes
```

## Code: Validate with bounds

```python
import math

def is_valid_bst(root):
    def check(node, low, high):
        if not node:
            return True
        if not low < node.val < high:       # the bounds come from every ancestor
            return False
        return check(node.left, low, node.val) and check(node.right, node.val, high)

    return check(root, -math.inf, math.inf)
```

## Code: Lowest common ancestor by walking down

```python
def lowest_common_ancestor(root, first, second):
    """Node where the paths to the values `first` and `second` split (both are in the tree)."""
    node = root
    while node:
        if first < node.val and second < node.val:
            node = node.left
        elif first > node.val and second > node.val:
            node = node.right
        else:
            return node                     # they split here, or one of them is this node
    return None
```
