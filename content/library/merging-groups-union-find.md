---
slug: merging-groups-union-find
kind: pattern
title: Groups that keep merging mean union-find
topic: Graphs
section: Choosing a technique
summary: When connections arrive one by one and you ask "same group?", keep a parent per element and merge roots.
related: [684, 323, 261, 1584]
version: 1
---

## Rule

If edges arrive one at a time and the question is whether two elements are already connected, or how many groups remain, use union-find: each element points toward a root, and an edge merges two roots.

## Why

With path compression and union by size each operation is close to O(1), and no graph is ever rebuilt or searched again.

## Example

Redundant Connection: the first edge whose two ends already share a root closes a cycle. Number of Connected Components: start with n groups and subtract one per successful merge.

## Trap

Union-find answers "connected?" but not "by which path?" or "how far?". For distances or the route itself, build the graph and search it.
