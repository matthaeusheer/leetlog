---
slug: prerequisites-topological-sort
kind: pattern
title: Tasks with prerequisites mean a topological sort
topic: Graphs
section: Choosing a technique
summary: When things must come after other things, order them by repeatedly taking whatever has no open dependency.
related: [207, 210, 269]
version: 1
---

## Rule

If items depend on other items (courses, build steps, letters of an alien alphabet), draw an edge from each prerequisite to what needs it and take nodes in topological order: always the ones with no unfinished prerequisite.

## Why

A node with no incoming edge can safely go next. Removing it may free others, and each node and edge is handled once: O(V + E).

## Example

Course Schedule: can every course be taken? Course Schedule II: in what order? Alien Dictionary: first build the edges by comparing neighbouring words, then sort.

## Trap

A cycle means no valid order. Kahn's algorithm shows it as fewer nodes in the output than in the graph: check that count rather than assuming success.
