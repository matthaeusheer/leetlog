---
slug: dp-two-strings
kind: template
title: Two-String DP
topic: 2-D DP
summary: Tabulate the answer for every pair of prefixes, from the last characters and three smaller pairs.
related: [1143, 72, 97, 115, 10]
version: 1
---

## Signals

- Two strings or sequences compared character by character
- "Longest common ...", "fewest edits", "how many ways to form one from the other"
- Matching the last characters reduces the question to shorter prefixes
- The brute-force recursion revisits the same pair of positions many times

## Data structures

- A table of `(m + 1) x (n + 1)`: cell `[row][col]` answers for the first `row` characters of one string and the first `col` of the other
- Row 0 and column 0 stand for an empty prefix
- Two rows instead of the table when only the value is needed

## Time

O(m * n) for strings of length m and n.

## Space

O(m * n) for the table; O(min(m, n)) keeping only the previous row.

## Variations

- Longest common subsequence: on a match take the diagonal + 1, else the max of above and left (Longest Common Subsequence)
- Edit distance: on a match take the diagonal, else 1 + the min of delete, insert and replace (Edit Distance)
- Count ways to form the target: on a match add the diagonal to the cell above (Distinct Subsequences)
- Pattern matching with `*` and `.`: the same table, a `*` reads two columns back (Regular Expression Matching)

## Pitfalls

- The table is one larger than each string: cell `[row][col]` compares `first[row - 1]` with `second[col - 1]`
- Seed row 0 and column 0 for what an empty prefix is worth (0 for LCS, `row` or `col` edits for edit distance)
- With two rolling rows, save the old diagonal before overwriting it

## Code: Longest common subsequence

```python
def longest_common_subsequence(first, second):
    table = [[0] * (len(second) + 1) for _ in range(len(first) + 1)]   # row/col 0: empty prefix
    for row in range(1, len(first) + 1):
        for col in range(1, len(second) + 1):
            if first[row - 1] == second[col - 1]:
                table[row][col] = table[row - 1][col - 1] + 1
            else:
                table[row][col] = max(table[row - 1][col], table[row][col - 1])
    return table[-1][-1]
```

## Code: Edit distance

```python
def edit_distance(source, target):
    rows, cols = len(source), len(target)
    table = [[0] * (cols + 1) for _ in range(rows + 1)]
    for row in range(rows + 1):
        table[row][0] = row                 # delete every character
    for col in range(cols + 1):
        table[0][col] = col                 # insert every character
    for row in range(1, rows + 1):
        for col in range(1, cols + 1):
            if source[row - 1] == target[col - 1]:
                table[row][col] = table[row - 1][col - 1]
            else:
                table[row][col] = 1 + min(
                    table[row - 1][col],        # delete
                    table[row][col - 1],        # insert
                    table[row - 1][col - 1],    # replace
                )
    return table[rows][cols]
```
