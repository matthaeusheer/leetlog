import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Executable text only: comments may mention anything. */
const config = readFileSync(".github/release.yml", "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("#"))
  .join("\n");

/** Category blocks in file order: each starts at a `- title:` line. */
const categories = config
  .split(/^\s*- title:/m)
  .slice(1)
  .map((block) => {
    const [title, ...rest] = block.split("\n");
    const labels = [...rest.join("\n").matchAll(/^\s*- ["']?([^"'\n]+?)["']?\s*$/gm)].map(
      (m) => m[1],
    );
    return { title: title.trim(), labels };
  });

describe("release notes config", () => {
  it("groups the fix agent's work first, then dependency updates, then everything else", () => {
    expect(config).toMatch(/^changelog:\s*\n\s+categories:/m);
    expect(categories.map((c) => c.labels)).toEqual([
      ["agent-fix", "agent-revert"],
      ["dependencies"],
      ["*"],
    ]);
    for (const c of categories) expect(c.title).not.toBe("");
  });

  it("excludes nothing, so every merged pull request appears", () => {
    expect(config).not.toContain("exclude");
  });
});
