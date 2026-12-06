import random
import re

trie = Trie()
trie.insert("apple")
assert trie.search("apple")
assert not trie.search("app")                       # only a prefix so far
assert trie.starts_with("app")
trie.insert("app")
assert trie.search("app")
assert not trie.starts_with("b")
assert trie.starts_with("")                          # every word starts with the empty prefix
assert not trie.search("")

empty = Trie()
assert not empty.search("a")
assert not empty.starts_with("a")

words = WordDictionary()
for word in ("bad", "dad", "mad"):
    words.add_word(word)
assert not words.search("pad")
assert words.search("bad")
assert words.search(".ad")
assert words.search("b..")
assert not words.search("b.")                        # the prefix "ba" is not a word
assert not words.search("....")
assert not WordDictionary().search(".")

# The match must try more than the first child that fits.
words = WordDictionary()
words.add_word("ab")
words.add_word("cd")
assert words.search(".d")

rng = random.Random(61)
for _ in range(300):
    stored = {"".join(rng.choice("abc") for _ in range(rng.randint(0, 4))) for _ in range(rng.randint(0, 6))}
    trie, words = Trie(), WordDictionary()
    for word in stored:
        trie.insert(word)
        words.add_word(word)
    query = "".join(rng.choice("abc.") for _ in range(rng.randint(1, 4)))
    plain = query.replace(".", "a")
    assert trie.search(plain) == (plain in stored)
    assert trie.starts_with(plain) == any(word.startswith(plain) for word in stored)
    pattern = re.compile(query.replace(".", "[a-c]"))
    assert words.search(query) == any(pattern.fullmatch(word) for word in stored)
