---
slug: dummy-head
kind: pattern
title: When the head can change, start from a dummy node
topic: Linked List
section: Choosing a technique
summary: Put a placeholder node before the head so the first node needs no special case.
related: [21, 19, 2, 25]
version: 1
---

## Rule

If the operation may remove, replace or build the head of a list, create a dummy node that points at the head, work from it, and return `dummy.next`.

## Why

Every real node then has a node before it, so inserting and deleting use one code path. The branches for "empty list" and "change the first node" disappear.

## Example

Merge Two Sorted Lists: append to a tail that starts at the dummy. Remove Nth Node From End of List: when the head is the one removed, the dummy is the node before it.

## Trap

Return `dummy.next`, not the old `head`: the head may be gone or moved.
