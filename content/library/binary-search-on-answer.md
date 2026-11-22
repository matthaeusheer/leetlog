---
slug: binary-search-on-answer
kind: pattern
title: Search on the answer when feasibility only flips once
topic: Binary Search
section: Choosing a technique
summary: If you can test a guess with yes or no, and yes never turns back into no, binary search the guesses.
related: [875, 153, 33, 704]
version: 1
---

## Rule

If you can test a candidate answer with a yes/no check, and growing the candidate can only turn no into yes (never the reverse), binary search the candidates, not the input.

## Why

The check splits all candidates into a block of no followed by a block of yes. Finding the border takes O(log range) checks, however messy the input is.

## Example

Koko Eating Bananas: "can she finish at speed s?" is monotonic in s. Search the speed between 1 and the biggest pile.

## Trap

Off-by-one bounds. Choose one convention (`[lo, hi)`), make each branch shrink the range, and start with bounds that really contain the answer.
