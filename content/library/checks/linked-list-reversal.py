import random


def build(values):
    dummy = ListNode()
    node = dummy
    for value in values:
        node.next = ListNode(value)
        node = node.next
    return dummy.next


def to_list(head):
    values = []
    while head:
        values.append(head.val)
        head = head.next
    return values


assert to_list(reverse_list(build([1, 2, 3, 4, 5]))) == [5, 4, 3, 2, 1]
assert to_list(reverse_list(build([1, 2]))) == [2, 1]
assert to_list(reverse_list(build([7]))) == [7]
assert reverse_list(None) is None

assert to_list(reverse_between(build([1, 2, 3, 4, 5]), 2, 4)) == [1, 4, 3, 2, 5]
assert to_list(reverse_between(build([1, 2, 3]), 1, 3)) == [3, 2, 1]     # starts at the head
assert to_list(reverse_between(build([5]), 1, 1)) == [5]
assert to_list(reverse_between(build([3, 5]), 2, 2)) == [3, 5]

rng = random.Random(23)
for _ in range(300):
    values = [rng.randint(0, 9) for _ in range(rng.randint(0, 10))]
    assert to_list(reverse_list(build(values))) == values[::-1]
    if values:
        left = rng.randint(1, len(values))
        right = rng.randint(left, len(values))
        expected = values[: left - 1] + values[left - 1 : right][::-1] + values[right:]
        assert to_list(reverse_between(build(values), left, right)) == expected
