---
slug: topological-sort
kind: template
title: Topological Sort
topic: Graphs
summary: Repeatedly take a node with no unmet prerequisites and release its dependents; nodes left over sit on a cycle.
related: [207, 210, 269]
version: 1
---

## Signals

- Tasks with "must come before" rules, and an order that respects all of them
- "Can everything be finished?": is there a cycle in a directed graph
- Pairs where one item depends on the other
- An ordering that has to be inferred from pairwise comparisons

## Data structures

- An adjacency list from each node to the nodes that depend on it
- `indegree`: how many unmet prerequisites each node still has
- `collections.deque` of nodes whose in-degree is 0

## Time

O(V + E) for V nodes and E edges: each node is dequeued once, each edge lowers one in-degree once.

## Space

O(V + E) for the adjacency list, O(V) for the in-degrees and the queue.

## Variations

- Can finish: compare the length of the order with the node count (Course Schedule)
- The order itself: return it, or an empty list on a cycle (Course Schedule II)
- Derive the edges first: neighbouring words give one edge at their first differing letter (Alien Dictionary)
- Fewest rounds when independent tasks run in parallel: process the queue level by level and count the levels
- DFS with three states: reaching a node still on the current path is a cycle; reversed post-order is a valid order

## Pitfalls

- Edge direction: `[course, prereq]` means `prereq -> course`; reversed edges give a reversed order
- A cycle raises nothing: its nodes never reach in-degree 0, so check `len(order) == node_count`
- Seed the queue with every node of in-degree 0, isolated ones included
- In DFS, a visited flag alone mistakes a finished node for a cycle: keep "on the path" and "done" apart

## Code: Kahn's algorithm (course order)

```python
from collections import deque

def course_order(course_count, prerequisites):
    graph = [[] for _ in range(course_count)]
    indegree = [0] * course_count
    for course, prereq in prerequisites:
        graph[prereq].append(course)        # prereq -> course
        indegree[course] += 1
    queue = deque(node for node in range(course_count) if indegree[node] == 0)
    order = []
    while queue:
        node = queue.popleft()
        order.append(node)
        for dependent in graph[node]:
            indegree[dependent] -= 1
            if indegree[dependent] == 0:    # its last prerequisite is done
                queue.append(dependent)
    return order if len(order) == course_count else []   # short: a cycle blocked the rest
```

## Code: DFS with three states

```python
def topo_order_dfs(node_count, edges):
    graph = [[] for _ in range(node_count)]
    for source, target in edges:
        graph[source].append(target)        # source comes before target
    UNSEEN, ACTIVE, DONE = 0, 1, 2
    state = [UNSEEN] * node_count
    postorder = []

    def visit(node):
        state[node] = ACTIVE
        for neighbor in graph[node]:
            if state[neighbor] == ACTIVE:
                return False                # back to the current path: a cycle
            if state[neighbor] == UNSEEN and not visit(neighbor):
                return False
        state[node] = DONE
        postorder.append(node)              # after everything that must follow it
        return True

    for node in range(node_count):
        if state[node] == UNSEEN and not visit(node):
            return []
    return postorder[::-1]
```
