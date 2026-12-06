---
slug: fast-slow-pointers
kind: template
title: Fast and Slow Pointers
topic: Linked List
summary: Step one pointer once and another twice; they meet inside a cycle, and the slow one stops at the middle.
related: [141, 287, 202, 19]
version: 1
---

## Signals

- A linked list where the length and random access are not at hand
- "Does it loop?" or "where does the loop begin?" in O(1) extra space
- The middle of a list, or the node k from the end, in one pass
- A sequence built by `nxt = f(current)` that must repeat sooner or later (Happy Number)

## Data structures

- Two node references, `slow` and `fast`, both starting at `head`
- Nothing else: no set of visited nodes

## Time

O(n), n the number of nodes: `fast` closes the gap by one node per step once both are in the cycle.

## Space

O(1).

## Variations

- Cycle yes or no: return as soon as the two meet (Linked List Cycle)
- Cycle start: after they meet, restart one at `head` and step both once until they meet again
- Array as a list: index to value is the `next` link, the cycle start is the repeated value (Find the Duplicate Number)
- Fixed gap: move `fast` k steps ahead, then both at the same speed (Remove Nth Node From End of List)
- Middle, then reverse the second half (Reorder List, palindrome list)

## Pitfalls

- Check `fast and fast.next` before stepping twice, or the end of the list raises `AttributeError`
- Compare nodes with `is`, not by value: two nodes can hold the same value
- Start both at `head`; starting `fast` one ahead shifts the middle and breaks the cycle-start step
- Even length: this loop ends at the second middle; loop on `fast.next and fast.next.next` for the first

## Code: Find where a cycle starts

```python
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def cycle_start(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:                    # inside the cycle
            slow = head                     # head and meeting point are equally far from the start
            while slow is not fast:
                slow, fast = slow.next, fast.next
            return slow
    return None                             # fast fell off the end: no cycle
```

## Code: Middle of a list

```python
def middle_node(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
    return slow                             # second middle when the length is even
```
