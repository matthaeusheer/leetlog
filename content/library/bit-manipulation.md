---
slug: bit-manipulation
kind: template
title: Bit Manipulation
topic: Bit Manipulation
summary: Use XOR to cancel pairs, value & (value - 1) to drop the lowest set bit, and integers as masks over a set.
related: [136, 191, 338, 268, 190, 371]
version: 1
---

## Signals

- Every value appears twice except one, so pairs can cancel
- Counting set bits, or testing for a power of two
- Every subset of a small collection (up to about 20 items)
- "Without `+`", or with O(1) extra space where a set would be the obvious tool

## Data structures

- Plain integers: `^` (XOR), `&`, `|`, `<<`, `>>`
- An integer `mask` whose bit `index` says whether item `index` is in the subset

## Time

O(n) for one pass over n values (or counts up to n); O(n * 2^n) to list every subset of n items.

## Space

O(1) extra; the outputs take O(n) for the count table and O(n * 2^n) for all subsets.

## Variations

- XOR every index and every value: what remains is the missing one (Missing Number)
- Count set bits in one number: repeat `value &= value - 1` until zero (Number of 1 Bits)
- Power of two: `value > 0 and value & (value - 1) == 0`
- Add without `+`: XOR is the sum without carries, `(first & second) << 1` the carries; repeat under a 32-bit mask (Sum of Two Integers)
- Reverse the bits: shift the lowest bit out of the input and into the result, 32 times (Reverse Bits)

## Pitfalls

- Python ints are unbounded: mask with `0xFFFFFFFF` when 32-bit behaviour matters, and map results with bit 31 set back with `- (1 << 32)`
- `~value` is `-value - 1` in Python, not a 32-bit flip: use `value ^ 0xFFFFFFFF`
- Shifts bind looser than `+` and `-`: `1 << index + 1` shifts by `index + 1`
- XOR cancelling needs every other value an even number of times

## Code: The one value without a pair

```python
def single_number(nums):
    result = 0
    for value in nums:
        result ^= value             # value ^ value == 0, so pairs cancel
    return result
```

## Code: Set bits of every number up to a limit

```python
def count_bits(limit):
    bits = [0] * (limit + 1)
    for value in range(1, limit + 1):
        bits[value] = bits[value & (value - 1)] + 1   # one set bit fewer, already known
    return bits
```

## Code: Every subset as a bit mask

```python
def subsets(items):
    return [
        [item for index, item in enumerate(items) if mask >> index & 1]
        for mask in range(1 << len(items))          # bit index set: take item index
    ]
```
