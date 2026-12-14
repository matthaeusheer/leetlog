---
slug: union-find
kind: template
title: Union-Find
topic: Graphs
summary: Each node points toward its group's root; find with path compression, union hangs the smaller root under the larger.
related: [684, 323, 261, 1584]
version: 1
---

## Signals

- Edges arrive one at a time and the question is "are these two already connected?"
- Merging or counting groups (components, accounts, friend circles)
- Spotting the edge that closes a cycle in an undirected graph
- Joining the cheapest edges between different groups (Kruskal's minimum spanning tree)

## Data structures

- `parent`: a list where each node points toward its root (a dict when nodes are labels)
- `sizes`: group sizes, read only at roots
- A counter of components, decreased on every successful union

## Time

Close to O(1) amortised per operation with both tricks (the inverse Ackermann function of n); O(log n) with path compression alone.

## Space

O(n) for `parent` and `sizes`.

## Variations

- Count components: start at n, subtract one per successful union (Number of Connected Components in an Undirected Graph)
- Cycle detection: an edge whose ends already share a root closes a cycle (Redundant Connection)
- Valid tree: exactly n - 1 edges and no union fails (Graph Valid Tree)
- Minimum spanning tree: sort edges by cost, keep each one whose union succeeds (Min Cost to Connect All Points)

## Pitfalls

- Compare roots, `find(first) == find(second)`, never `parent[first] == parent[second]`
- Link root to root: `parent[second] = first` detaches `second` from its own group
- Nodes numbered from 1: size `parent` as n + 1
- Directed graphs: union-find ignores direction, so it cannot find a directed cycle

## Code: Union-Find with path compression and union by size

```python
class UnionFind:
    def __init__(self, node_count):
        self.parent = list(range(node_count))
        self.sizes = [1] * node_count
        self.components = node_count

    def find(self, node):
        while self.parent[node] != node:
            self.parent[node] = self.parent[self.parent[node]]   # path halving
            node = self.parent[node]
        return node

    def union(self, first, second):
        root_a, root_b = self.find(first), self.find(second)
        if root_a == root_b:
            return False                    # already in one group
        if self.sizes[root_a] < self.sizes[root_b]:
            root_a, root_b = root_b, root_a
        self.parent[root_b] = root_a        # smaller tree under the larger keeps paths short
        self.sizes[root_a] += self.sizes[root_b]
        self.components -= 1
        return True
```

## Code: Edge that closes a cycle (Redundant Connection)

```python
def redundant_connection(edges):
    parent = list(range(len(edges) + 1))    # nodes are numbered 1 to n

    def find(node):
        while parent[node] != node:
            parent[node] = parent[parent[node]]
            node = parent[node]
        return node

    for source, target in edges:
        root_a, root_b = find(source), find(target)
        if root_a == root_b:
            return [source, target]         # already connected: this edge makes a cycle
        parent[root_a] = root_b
    return []
```
