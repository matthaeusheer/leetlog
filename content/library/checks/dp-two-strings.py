import functools
import itertools
import random

assert longest_common_subsequence("abcde", "ace") == 3
assert longest_common_subsequence("abc", "abc") == 3
assert longest_common_subsequence("abc", "def") == 0
assert longest_common_subsequence("", "abc") == 0
assert longest_common_subsequence("a", "a") == 1

assert edit_distance("horse", "ros") == 3
assert edit_distance("intention", "execution") == 5
assert edit_distance("", "abc") == 3
assert edit_distance("abc", "") == 3
assert edit_distance("", "") == 0
assert edit_distance("same", "same") == 0


def is_subsequence(part, whole):
    chars = iter(whole)
    return all(char in chars for char in part)


@functools.cache
def edits(source, target):
    if not source or not target:
        return len(source) + len(target)
    if source[0] == target[0]:
        return edits(source[1:], target[1:])
    return 1 + min(edits(source[1:], target), edits(source, target[1:]), edits(source[1:], target[1:]))


rng = random.Random(31)
for _ in range(300):
    first = "".join(rng.choice("abc") for _ in range(rng.randint(0, 6)))
    second = "".join(rng.choice("abc") for _ in range(rng.randint(0, 6)))
    brute = max(
        size
        for size in range(len(first) + 1)
        for picked in itertools.combinations(first, size)
        if is_subsequence(picked, second)
    )
    assert longest_common_subsequence(first, second) == brute
    assert edit_distance(first, second) == edits(first, second)
