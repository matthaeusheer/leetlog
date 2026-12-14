import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePatterns, patternToMarkdown } from "./parse-patterns";
import {
  parseProblemRef,
  parseTemplates,
  splitTopLevel,
  templateToMarkdown,
} from "./parse-templates";

const seed = (name: string) =>
  readFileSync(join(__dirname, "../../../supabase/seed-content", name), "utf8");

describe("parseTemplates", () => {
  const templates = parseTemplates(seed("templates.md"));

  it("parses every seed template with its fixed sections", () => {
    expect(templates.map((template) => template.name)).toEqual([
      "Plain Recursion",
      "Memoization",
      "Tree DFS (recursive)",
      "Tree BFS (level-order)",
    ]);
    const bfs = templates[3];
    expect(bfs.topic).toBe("Trees");
    expect(bfs.signals).toContain("right/left side view");
    expect(bfs.timeComplexity).toBe("O(n)");
    expect(bfs.pitfalls).toContain("deque.popleft()");
  });

  it("keeps code examples titled, ordered and verbatim (including # comments)", () => {
    const dfs = templates[2];
    expect(dfs.examples).toHaveLength(5);
    expect(dfs.examples[0].title).toBe(
      "Example 1: Bottom-up, return one thing and record another (Diameter, 543)",
    );
    expect(dfs.examples[4].code).toContain("    # visit(node)");
    expect(dfs.examples[0].language).toBe("python");
    expect(templates[3].examples[0].code).toContain("queue.popleft()");
  });

  it("parses problem references, including commas inside parentheses", () => {
    const recursion = templates[0];
    expect(recursion.problems).toContainEqual({ name: "Pow(x, n)", number: 50 });
    expect(recursion.problems).toHaveLength(7);
    expect(splitTopLevel("Pow(x, n) (50), Same Tree (100)")).toEqual([
      "Pow(x, n) (50)",
      "Same Tree (100)",
    ]);
    expect(parseProblemRef("104")).toEqual({ name: null, number: 104 });
    expect(parseProblemRef("Two Sum")).toEqual({ name: "Two Sum", number: null });
  });

  it("round-trips through templateToMarkdown", () => {
    for (const template of templates) {
      expect(parseTemplates(templateToMarkdown(template))[0]).toEqual(template);
    }
  });

  it("exports complexity under the labels the app shows", () => {
    const markdown = templateToMarkdown(templates[3]);
    expect(markdown).toContain("## Time Complexity\nO(n)");
    expect(markdown).toContain("## Space Complexity\n");
  });

  it("ignores headings that are not templates", () => {
    expect(parseTemplates("# Appendix A\n\nSome intro\n\n---\n")).toEqual([]);
  });
});

describe("parsePatterns", () => {
  const patterns = parsePatterns(seed("patterns.md"));

  it("parses every seed pattern with its section", () => {
    expect(patterns).toHaveLength(24);
    expect(patterns[0]).toMatchObject({
      title: "When do I need a helper function?",
      section: "Recursion design",
      topics: ["Recursion", "Trees"],
      templateNames: ["Plain Recursion", "Tree DFS"],
      problemNumbers: [104, 1448, 98, 543, 257],
    });
    expect(patterns.at(-1)?.section).toBe("Python");
  });

  it("handles optional fields and links with only numbers or only templates", () => {
    const record = patterns.find((pattern) => pattern.title === "Record vs return asymmetry");
    expect(record?.why).toBeNull();
    const ceil = patterns.find((pattern) => pattern.title === "Integer ceil division");
    expect(ceil?.templateNames).toEqual([]);
    expect(ceil?.problemNumbers).toEqual([875]);
    const shape = patterns.find((pattern) => pattern.title.startsWith("DFS O(h)"));
    expect(shape?.problemNumbers).toEqual([]);
    expect(shape?.templateNames).toEqual(["Tree DFS", "Tree BFS"]);
  });

  it("finds nonlocal in the pattern text", () => {
    expect(patterns.some((pattern) => pattern.rule.includes("nonlocal"))).toBe(true);
  });

  it("round-trips through patternToMarkdown", () => {
    for (const pattern of patterns) {
      expect(parsePatterns(patternToMarkdown(pattern))[0]).toEqual({ ...pattern, section: null });
    }
  });
});

describe("NeetCode 150 catalog", async () => {
  const { NEETCODE_150, catalogProblem } = await import("./neetcode150");
  it("has 150 unique problems", () => {
    expect(NEETCODE_150).toHaveLength(150);
    expect(new Set(NEETCODE_150.map((problem) => problem.number)).size).toBe(150);
  });
  it("resolves numbers to canonical names", () => {
    expect(catalogProblem(104)?.name).toBe("Maximum Depth of Binary Tree");
    expect(catalogProblem(509)?.topic).toBe("1-D DP");
  });
});
