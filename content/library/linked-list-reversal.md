---
slug: linked-list-reversal
kind: template
title: Reverse a Linked List
topic: Linked List
summary: Walk the list once and point each `next` link back at the previous node; a dummy head covers the first node.
related: [206, 25, 143]
version: 1
---

## Signals

- Reverse all or part of a singly linked list in place
- The second half has to be read backwards (Reorder List, palindrome list)
- The list is processed in fixed-size groups
- O(1) extra space, so no copying the values into an array

## Data structures

- Three references: `prev`, `curr` and `nxt` (the saved rest of the list)
- A dummy node in front of `head` whenever the head itself can change

## Time

O(n), n the number of nodes.

## Space

O(1) for the loops shown; a recursive reversal uses O(n) stack.

## Variations

- Recursive: reverse the rest, then `head.next.next = head` and `head.next = None`
- Sublist between two positions: stop at the node before it, then move nodes to its front one by one
- Groups of k: reverse each full group, leave a short tail as it is (Reverse Nodes in k-Group)
- Find the middle, reverse the second half, then weave the halves together (Reorder List)

## Pitfalls

- Save `curr.next` before overwriting it, or the rest of the list is lost
- Return `prev`, not `head`: after the loop `head` is the tail and `curr` is `None`
- Without a dummy node, a reversal that starts at the first node needs its own special case
- Reconnect both ends of a reversed piece: a missed link drops the tail or makes a cycle

## Code: Reverse the whole list

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def reverse_list(head):
    prev, curr = None, head
    while curr:
        nxt = curr.next                     # save the rest before the link is overwritten
        curr.next = prev
        prev, curr = curr, nxt
    return prev                             # the old tail is the new head
```

## Code: Reverse positions left to right (1-based)

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def reverse_between(head, left, right):
    dummy = ListNode(0, head)               # the sublist may start at the head
    before = dummy
    for _ in range(left - 1):
        before = before.next                # node just before the sublist
    tail = before.next                      # first of the sublist, ends up last
    for _ in range(right - left):
        moved = tail.next
        tail.next = moved.next              # unlink the node after the tail
        moved.next = before.next            # and put it at the front of the sublist
        before.next = moved
    return dummy.next
```
