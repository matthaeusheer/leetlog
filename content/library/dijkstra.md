---
slug: dijkstra
kind: template
title: Dijkstra
topic: Advanced Graphs
summary: Pop the closest node from a min-heap and relax its edges; a node's first pop is its final distance.
related: [743, 778, 787]
version: 1
---

## Signals

- Shortest path or cheapest route on a weighted graph
- Every weight is zero or positive
- BFS would do if every edge cost the same, but the costs differ
- "Time for a signal to reach every node", "least effort along a route"

## Data structures

- An adjacency list: `graph[node]` holds `(neighbor, weight)` pairs
- `heapq` of `(dist, node)` entries, smallest distance first
- A `dist` dict of the best distance found so far

## Time

O((V + E) log V) for V nodes and E edges: each edge pushes at most one heap entry.

## Space

O(V + E) for the graph, the heap and `dist`.

## Variations

- Minimax path: a route costs its largest step, so push `max(cost, weight)` instead of the sum (Swim in Rising Water)
- One target: stop when it is popped, its distance is already final
- At most k stops: Bellman-Ford for k + 1 rounds, O(k * E), each round reading only the previous one (Cheapest Flights Within K Stops)
- Negative weights: Bellman-Ford over V - 1 rounds; Dijkstra gives wrong answers

## Pitfalls

- Skip a popped entry whose distance is larger than `dist[node]`: it is stale, and relaxing from it wastes work
- A node is settled when popped, not when pushed (unlike BFS): the first push is not always the shortest
- With a stop limit, the cheapest path to a node may use too many stops: Dijkstra on cost alone prunes the path that fits
- Nodes never reached are missing from `dist`: check the count before taking a maximum

## Code: Time for a signal to reach every node

```python
import heapq
from collections import defaultdict

def network_delay(times, node_count, source):
    graph = defaultdict(list)
    for start, end, weight in times:
        graph[start].append((end, weight))
    dist = {source: 0}
    heap = [(0, source)]
    while heap:
        cost, node = heapq.heappop(heap)
        if cost > dist[node]:
            continue                        # stale: a shorter path was pushed later
        for neighbor, weight in graph[node]:
            new_cost = cost + weight
            if new_cost < dist.get(neighbor, float("inf")):
                dist[neighbor] = new_cost
                heapq.heappush(heap, (new_cost, neighbor))
    return max(dist.values()) if len(dist) == node_count else -1
```

## Code: Cheapest price with at most k stops (Bellman-Ford)

```python
def cheapest_within_stops(node_count, flights, source, target, k):
    prices = [float("inf")] * node_count
    prices[source] = 0
    for _ in range(k + 1):                  # k stops means at most k + 1 flights
        updated = prices[:]                 # read last round only: one more flight per round
        for start, end, price in flights:
            if prices[start] + price < updated[end]:
                updated[end] = prices[start] + price
        prices = updated
    return prices[target] if prices[target] < float("inf") else -1
```
