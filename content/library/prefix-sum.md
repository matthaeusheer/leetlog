---
slug: prefix-sum
kind: template
title: Prefix Sum
topic: Arrays & Hashing
summary: Store running totals once so a range sum is one subtraction; count earlier totals to find sums of k.
related: [238, 42, 53]
version: 1
---

## Signals

- Many sum queries over ranges of an array that does not change
- "Count the subarrays whose sum is k", and values can be negative
- A sliding window breaks because adding an element can shrink the sum
- Each answer combines everything left of an index with everything right of it

## Data structures

- A prefix list one longer than the input, `prefix[0] = 0`
- A hash map `total -> how many prefixes reached it`

## Time

O(n) to build or to count, then O(1) per range query.

## Space

O(n) for the prefix list or the map; O(1) extra for the prefix/suffix product.

## Variations

- Range sum: `prefix[right + 1] - prefix[left]`
- Subarray sum equals k: count earlier prefixes equal to `running - target`
- Prefix and suffix passes: product of everything except the current element (Product of Array Except Self)
- Prefix and suffix maximums: water above a bar is capped by the lower of the two (Trapping Rain Water)
- Best range sum: `prefix[right]` minus the smallest prefix before it (Maximum Subarray)

## Pitfalls

- Off by one: with the leading 0, the inclusive range `[left, right]` is `prefix[right + 1] - prefix[left]`
- Seed the map with `{0: 1}`, or subarrays that start at index 0 are missed
- Look up before adding the current total, or a target of 0 counts the empty subarray
- Product except self: dividing the total product fails on a zero; use the two passes

## Code: Range sums in O(1)

```python
from itertools import accumulate

def build_prefix(nums):
    return [0, *accumulate(nums)]                # prefix[index] = sum(nums[:index])

def range_sum(prefix, left, right):
    return prefix[right + 1] - prefix[left]      # inclusive on both ends
```

## Code: Count subarrays that sum to a target

```python
from collections import defaultdict

def count_subarrays_with_sum(nums, target):
    seen = defaultdict(int)
    seen[0] = 1                          # the empty prefix: subarrays starting at 0
    running = count = 0
    for value in nums:
        running += value
        count += seen[running - target]  # each earlier prefix leaves exactly target
        seen[running] += 1               # after the lookup
    return count
```

## Code: Product of everything except self

```python
def product_except_self(nums):
    answer = [1] * len(nums)
    left_product = 1
    for index in range(len(nums)):
        answer[index] = left_product     # everything to the left
        left_product *= nums[index]
    right_product = 1
    for index in reversed(range(len(nums))):
        answer[index] *= right_product   # times everything to the right
        right_product *= nums[index]
    return answer
```
