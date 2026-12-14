---
slug: graph-traversal
kind: template
title: Graph Traversal
topic: Graphs
summary: Turn the edges into an adjacency list, then walk it with DFS or BFS and a seen set so each node is visited once.
related: [323, 133, 261, 127]
version: 1
---

## Signals

- Nodes and edges given as pairs or as neighbour lists, not as a grid
- "Is there a path", "how many groups", "which nodes can be reached"
- Fewest hops when every edge costs the same
- Copying or walking nodes that point at each other

## Data structures

- `defaultdict(list)` as the adjacency list
- A `seen` set (or a dict, when each node maps to something)
- A list as a stack for DFS, `collections.deque` as a queue for BFS

## Time

O(V + E) for V nodes and E edges: each node is pushed once, each edge read once per direction.

## Space

O(V + E) for the adjacency list, O(V) for the seen set and the stack or queue.

## Variations

- Count components: start a search from every unseen node and count the starts (Number of Connected Components in an Undirected Graph)
- Valid tree: exactly V - 1 edges and a single component (Graph Valid Tree)
- Clone: a dict from each original node to its copy doubles as the seen set (Clone Graph)
- Implicit graph: generate the neighbours on the fly instead of storing them (Word Ladder)

## Pitfalls

- An undirected edge goes into both lists
- Isolated nodes have no edges: loop over `range(node_count)`, not over the adjacency list's keys
- Mark a node as seen when you push it, not when you pop it, or it is queued many times
- Recursive DFS hits Python's recursion limit (about 1000) on a long chain: use an explicit stack

## Code: Count connected components (DFS)

```python
from collections import defaultdict

def count_components(node_count, edges):
    graph = defaultdict(list)
    for source, target in edges:
        graph[source].append(target)
        graph[target].append(source)        # undirected: both directions
    seen = set()
    components = 0
    for start in range(node_count):
        if start in seen:
            continue
        components += 1                     # an unseen node starts a new component
        seen.add(start)
        stack = [start]
        while stack:
            node = stack.pop()
            for neighbor in graph[node]:
                if neighbor not in seen:
                    seen.add(neighbor)      # marked on push
                    stack.append(neighbor)
    return components
```

## Code: Fewest edges between two nodes (BFS)

```python
from collections import defaultdict, deque

def fewest_edges(edges, start, goal):
    graph = defaultdict(list)
    for source, target in edges:
        graph[source].append(target)
        graph[target].append(source)
    seen = {start}
    queue = deque([(start, 0)])
    while queue:
        node, dist = queue.popleft()
        if node == goal:
            return dist                     # BFS reaches each node first by a shortest route
        for neighbor in graph[node]:
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append((neighbor, dist + 1))
    return -1
```
