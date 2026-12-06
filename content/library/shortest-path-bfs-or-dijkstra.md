---
slug: shortest-path-bfs-or-dijkstra
kind: pattern
title: Shortest path means BFS without weights, Dijkstra with them
topic: Graphs
section: Choosing a technique
summary: Fewest moves is BFS; cheapest route with non-negative costs is Dijkstra.
related: [127, 994, 743, 778]
version: 1
---

## Rule

If every move costs the same, the shortest path is a breadth-first search. If moves have different non-negative costs, use Dijkstra: a heap that always expands the cheapest known node next.

## Why

BFS reaches nodes in order of distance when all edges are equal, in O(V + E). With weights, the cheapest node in the heap can no longer be improved, which gives O(E log V).

## Example

Word Ladder and Rotting Oranges: equal steps, so BFS. Network Delay Time: travel times differ, so Dijkstra. Swim in Rising Water: the cost of a path is its highest cell, and Dijkstra still works.

## Trap

Negative weights break Dijkstra, and so does a limit on the number of edges (Cheapest Flights Within K Stops): use Bellman-Ford rounds instead.
