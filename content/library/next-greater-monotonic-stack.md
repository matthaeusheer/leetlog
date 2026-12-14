---
slug: next-greater-monotonic-stack
kind: pattern
title: Next greater or smaller element means a monotonic stack
topic: Stack
section: Choosing a technique
summary: For the nearest bigger or smaller neighbour of every element, keep the unanswered ones on a stack.
related: [739, 84, 853, 42]
version: 1
---

## Rule

If each element needs its nearest greater (or smaller) element to one side, scan once and keep a stack of the elements still waiting for an answer. A new element answers, and pops, every waiting element it beats.

## Why

The waiting elements stay in sorted order, so the new one only ever compares with the top. Every element is pushed and popped once: O(n) instead of O(n^2).

## Example

Daily Temperatures: a warmer day pops every cooler day still waiting. Largest Rectangle in Histogram: a shorter bar pops the taller bars and measures how far each could stretch.

## Trap

Push indices, not values, when the answer is a distance or a width, and choose `<` or `<=` on purpose: equal values decide which side gets the answer.
