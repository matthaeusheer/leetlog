---
slug: tree-answer-from-children
kind: pattern
title: An answer built from the subtrees means post-order DFS
topic: Trees
section: Choosing a technique
summary: When a node's answer depends on its children's answers, recurse first and combine on the way back up.
related: [104, 543, 110, 124]
version: 1
---

## Rule

If a node's answer depends on what its left and right subtrees report (a height, a sum, "is it balanced?"), recurse into both children first and combine their results at the node.

## Why

Each node is visited once and returns a small summary, so the whole tree is O(n), with O(h) stack for a tree of height h.

## Example

Maximum Depth of Binary Tree: `1 + max(left, right)`. Diameter of Binary Tree: return the height, and record `left + right` as a candidate at each node.

## Trap

What a node returns to its parent is often not the answer itself. Diameter and Binary Tree Maximum Path Sum return one branch upward but record the path through both children in a separate best.
