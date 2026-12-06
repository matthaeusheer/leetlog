---
slug: nested-means-stack
kind: pattern
title: Nested structure means a stack
topic: Stack
section: Choosing a technique
summary: When the most recent open thing must close first, keep the open things on a stack.
related: [20, 150, 678]
version: 1
---

## Rule

If the input nests (brackets, operators waiting for operands, function calls), push each opening and pop when it closes: the item that closes must match the top of the stack.

## Why

Last opened, first closed is exactly what a stack does. One pass, O(n) time.

## Example

Valid Parentheses: a closing bracket must match the top. Evaluate Reverse Polish Notation: numbers wait on the stack until an operator pops two of them.

## Trap

At the end the stack must be empty: an unclosed opening is as wrong as an unmatched closing. Check for an empty stack before popping.
