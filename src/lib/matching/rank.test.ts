import { describe, expect, it } from "vitest";
import { everything, patterns, problems, templates, topics } from "./golden-fixture";
import { chipMatches, type MatchItem, rankMatches } from "./rank";

const template = (id: string, title: string, text: string, extra: Partial<MatchItem> = {}) =>
  ({ kind: "template", id, title, text, ...extra }) satisfies MatchItem;

describe("rankMatches signals", () => {
  it("concepts: finds a DFS Template for 'recursion order' without a shared word", () => {
    const items = [
      template("dfs", "Depth-first search", "Go deep before wide."),
      template("window", "Sliding window", "Grow and shrink a range."),
    ];
    const [best] = rankMatches({ title: "Recursion order" }, items).template;
    expect(best.id).toBe("dfs");
    expect(best.signals.words).toBe(0);
    expect(best.signals.concepts).toBeGreaterThan(0);
  });

  it("concepts: traversal orders mean DFS, even in a Graphs Template, not a level-order BFS", () => {
    const items = [
      template(
        "bfs",
        "Tree BFS (level-order)",
        "Level by level, right side view, shortest path in an unweighted tree. Queue (collections.deque). O(w), the widest level. Zig-zag: reverse every other level. Snapshot len(queue) before the level loop.",
        { topics: [{ id: "trees", name: "Trees" }] },
      ),
      template(
        "dfs",
        "DFS on a Tree or Grid",
        "Connected region, number of islands, flood fill. A tree question answered from the answers of the children. Recursion, or an explicit stack. O(depth) for the recursion. Return a value up the tree (max depth, diameter).",
        { topics: [{ id: "graphs", name: "Graphs" }] },
      ),
    ];
    const ranked = rankMatches(
      {
        title: "Tree recursion order",
        text: "Pre-order when the parent decides something for its children, post-order when a node needs its children's results first, in-order to read a BST in sorted order.",
      },
      items,
    ).template;
    expect(ranked[0].id).toBe("dfs");
  });

  it("words: ranks by shared words where the lexicon knows nothing", () => {
    const items = [
      template("zebra", "Zebra stripes", "Count stripes on a zebra."),
      template("other", "Lion manes", "Measure manes."),
    ];
    const ranked = rankMatches({ title: "zebra stripe counting" }, items).template;
    expect(ranked.map((match) => match.id)).toEqual(["zebra"]);
    expect(ranked[0].signals.concepts).toBe(0);
  });

  it("spelling: a misspelt word still finds its item", () => {
    const items = [
      template("d", "Dijkstra", "Closest node first."),
      template("o", "Other", "Nothing."),
    ];
    const [best] = rankMatches({ title: "Dikstra" }, items).template;
    expect(best.id).toBe("d");
  });

  it("graph: of two equal items, the one sharing linked Problems ranks first", () => {
    const items = [
      template("a", "Notes", "Plain words.", { links: ["problem:p1"] }),
      template("b", "Notes", "Plain words.", { links: ["problem:p1", "problem:p2"] }),
    ];
    const ranked = rankMatches({ title: "Notes", links: ["problem:p1", "problem:p2"] }, items);
    expect(ranked.template.map((match) => match.id)).toEqual(["b", "a"]);
    expect(ranked.template[0].signals.graph).toBe(1);
  });

  it("topic: of two equal items, the one in the item's Topic ranks first", () => {
    const trees = { id: "t1", name: "Trees" };
    const items = [
      template("a", "Notes", "Plain words.", { topics: [{ id: "t2", name: "Graphs" }] }),
      template("b", "Notes", "Plain words.", { topics: [trees] }),
    ];
    const ranked = rankMatches({ title: "Notes", topics: [trees] }, items).template;
    expect(ranked[0].id).toBe("b");
    expect(ranked[0].signals.topic).toBe(1);
  });

  it("maps a Problem to concepts by its LeetCode number alone", () => {
    const [best] = rankMatches({ title: "", number: 207 }, topics).topic;
    expect(best.title).toMatch(/Graphs/);
  });
});

describe("rankMatches results", () => {
  it("leaves out the item itself, its links and its Topics", () => {
    const ranked = rankMatches(
      {
        title: "Tree DFS (recursive)",
        self: { kind: "template", id: "tpl-tree-dfs" },
        topics: [{ id: "topic-trees", name: "Trees" }],
        links: ["problem:p-104"],
      },
      everything,
      { limit: 100 },
    );
    const ids = Object.values(ranked).flatMap((list) => list.map((match) => match.id));
    expect(ids).not.toContain("tpl-tree-dfs");
    expect(ids).not.toContain("topic-trees");
    expect(ids).not.toContain("p-104");
  });

  it("returns at most `limit` per kind, best first", () => {
    const ranked = rankMatches({ title: "binary tree depth" }, everything, { limit: 2 });
    for (const list of Object.values(ranked)) {
      expect(list.length).toBeLessThanOrEqual(2);
      if (list.length === 2) expect(list[0].score).toBeGreaterThanOrEqual(list[1].score);
    }
  });

  it("suggests nothing for an empty draft or unrelated words", () => {
    for (const title of ["", "quarterly marketing offsite"]) {
      const ranked = rankMatches({ title }, everything);
      expect(Object.values(ranked).flat()).toEqual([]);
    }
  });
});

describe("rankMatches speed", () => {
  it("ranks 1000 candidates in under 20 ms while typing", () => {
    const base = [...templates, ...patterns, ...problems, ...topics];
    const candidates: MatchItem[] = Array.from({ length: 1000 }, (_, index) => {
      const item = base[index % base.length];
      return {
        ...item,
        id: `${item.id}-${index}`,
        text: `${item.text ?? ""} Note ${index}: revisit after a week, compare with the editorial.`,
        links: [`problem:p-${index % 37}`, `pattern:x-${index % 11}`],
      };
    });
    const query = {
      title: "Tree recursion order",
      text: "Pre-order when the parent decides, post-order when a node needs its children's results, in-order for a BST. ".repeat(
        4,
      ),
      links: ["problem:p-3", "problem:p-7"],
      topics: [{ id: "topic-trees", name: "Trees" }],
    };
    // Cold: every item read for the first time (a fresh server, or rows just changed).
    const coldStart = performance.now();
    rankMatches(query, candidates);
    // A loose guard only: a cold run competes with JIT warm-up and other test files.
    expect(performance.now() - coldStart).toBeLessThan(500);
    // Warm: the same rows again while the user types, only the query new.
    const times: number[] = [];
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      rankMatches({ ...query, title: `${query.title} draft ${run}` }, candidates);
      times.push(performance.now() - start);
    }
    expect(Math.min(...times)).toBeLessThan(20);
  });
});

describe("chipMatches", () => {
  const match = (id: string, score: number) => ({
    kind: "template" as const,
    id,
    title: id,
    score,
    signals: { concepts: 0, words: 0, spelling: 0, graph: 0, topic: 0 },
  });

  it("keeps up to 3 that are close to the best one", () => {
    const ranked = [match("a", 0.5), match("b", 0.4), match("c", 0.3), match("d", 0.28)];
    expect(chipMatches(ranked).map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("drops weak ones: far below the best, or below the floor", () => {
    expect(chipMatches([match("a", 0.6), match("b", 0.2)]).map((item) => item.id)).toEqual(["a"]);
    expect(chipMatches([match("a", 0.12)])).toEqual([]);
  });
});
