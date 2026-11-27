import { describe, expect, it } from "vitest";
import { stem, stripMarkdown, terms, tokenize, trigramSimilarity } from "./text";

describe("stripMarkdown", () => {
  it("keeps the words of links, emphasis, headings and code", () => {
    expect(
      stripMarkdown("## Rule\n**Post-order** via [this note](https://x.io/a) and `dfs(node)`"),
    ).toBe("Rule Post-order via this note and dfs(node)");
  });

  it("drops fence markers and their language, keeps the code", () => {
    expect(stripMarkdown("```python\nheapq.heappush(h, x)\n```")).toBe("heapq.heappush(h, x)");
  });
});

describe("tokenize", () => {
  it("lowercases, splits identifiers and keeps hyphenated words as parts", () => {
    expect(tokenize("Pre-order maxHeap top_k O(n)")).toEqual([
      "pre",
      "order",
      "max",
      "heap",
      "top",
      "k",
      "o",
      "n",
    ]);
  });

  it("keeps digits that belong to a word", () => {
    expect(tokenize("1-D DP and 3Sum")).toEqual(["1", "d", "dp", "and", "3sum"]);
  });
});

describe("stem", () => {
  it.each([
    ["traversals", "travers"],
    ["traversal", "travers"],
    ["traversing", "travers"],
    ["traverse", "travers"],
    ["queries", "query"],
    ["intervals", "interv"],
    ["interval", "interv"],
    ["sorted", "sort"],
    ["windows", "window"],
    ["class", "class"],
    ["dp", "dp"],
  ])("%s → %s", (word, expected) => {
    expect(stem(word)).toBe(expected);
  });
});

describe("terms", () => {
  it("stems and drops stop words", () => {
    expect(terms("The order of the traversals is what matters")).toEqual([
      "order",
      "travers",
      "matter",
    ]);
  });

  it("keeps hyphenated words whole: level-order is not about 'order'", () => {
    expect(terms("Level-order traversal, in-order walk")).toEqual([
      "levelorder",
      "travers",
      "inorder",
      "walk",
    ]);
  });
});

describe("trigramSimilarity", () => {
  it("is 1 for equal words and high for a missing hyphen", () => {
    expect(trigramSimilarity("preorder", "preorder")).toBe(1);
    expect(trigramSimilarity("preorder", "pre-order")).toBeGreaterThan(0.5);
  });

  it("is low for unrelated words", () => {
    expect(trigramSimilarity("heap", "graph")).toBeLessThan(0.2);
  });
});
