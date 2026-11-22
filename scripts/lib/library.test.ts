import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  type LibrarySource,
  parseLibraryItem,
  SLUG,
  SUMMARY_MAX,
} from "../../src/lib/library/content";
import {
  CONTENT_DIR,
  itemHash,
  loadLibrary,
  loadReleases,
  readCheck,
  renderRelease,
  versionReuse,
} from "./library";
import { loadLock, lockOnMain, lockProblems, sha256 } from "./library-lock";

const NEETCODE_TOPICS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Stack",
  "Binary Search",
  "Linked List",
  "Trees",
  "Tries",
  "Heap / Prio Queue",
  "Backtracking",
  "Graphs",
  "Advanced Graphs",
  "1-D DP",
  "2-D DP",
  "Greedy",
  "Intervals",
  "Math & Geometry",
  "Bit Manipulation",
  "Recursion",
];

const files = loadLibrary();
const items = files.map((file) => file.source);
const catalog = new Map(
  (
    JSON.parse(
      readFileSync(new URL("../../src/data/leetcode-problems.json", import.meta.url), "utf8"),
    ) as {
      n: number;
    }[]
  ).map((entry) => [entry.n, entry]),
);

describe("library content: shape", () => {
  it("has the launch set", () => {
    // Five ideas (two pointers, sliding window, binary search, monotonic stack, grid BFS) as
    // Templates, two matching Patterns, and the Hash Map pair every new user gets.
    expect(items.map((item) => item.slug).sort()).toEqual([
      "binary-search",
      "binary-search-on-answer",
      "grid-bfs",
      "hash-map",
      "hash-map-trade-space",
      "monotonic-stack",
      "sliding-window",
      "sliding-window-rule",
      "two-pointers",
    ]);
  });

  it("has unique, well-formed slugs that match the file name", () => {
    expect(new Set(items.map((item) => item.slug)).size).toBe(items.length);
    for (const { file, source } of files) {
      expect(source.slug, file).toMatch(SLUG);
      expect(`${source.slug}.md`).toBe(file);
    }
  });

  it("has unique titles per kind (they become names in the user's list)", () => {
    for (const kind of ["template", "pattern"] as const) {
      const titles = items.filter((item) => item.kind === kind).map((item) => item.title);
      expect(new Set(titles).size, kind).toBe(titles.length);
    }
  });

  it("has exactly one default Template and one default Pattern, both published", () => {
    for (const kind of ["template", "pattern"] as const) {
      const defaults = items.filter((item) => item.kind === kind && item.isDefault);
      expect(
        defaults.map((item) => item.slug),
        kind,
      ).toHaveLength(1);
      expect(defaults[0]?.published).toBe(true);
    }
  });

  it("uses topics the new-user topic list has", () => {
    for (const item of items) expect(NEETCODE_TOPICS, item.slug).toContain(item.topic);
  });

  it("keeps summaries short and free of line breaks", () => {
    for (const item of items) {
      expect(item.summary.length, item.slug).toBeLessThanOrEqual(SUMMARY_MAX);
      expect(item.summary).not.toMatch(/\n/);
    }
  });

  it("gives every item related problems that exist in the LeetCode catalog", () => {
    for (const item of items) {
      expect(item.related.length, item.slug).toBeGreaterThan(0);
      expect(new Set(item.related).size, `${item.slug} repeats a number`).toBe(item.related.length);
      for (const number of item.related)
        expect(catalog.has(number), `${item.slug}: LeetCode ${number} is not in the catalog`).toBe(
          true,
        );
    }
  });

  it("gives templates 1 to 3 Python examples and patterns none", () => {
    for (const item of items) {
      if (item.kind === "pattern") expect(item.code, item.slug).toEqual([]);
      else {
        expect(item.code.length, item.slug).toBeGreaterThanOrEqual(1);
        expect(item.code.length).toBeLessThanOrEqual(3);
        for (const example of item.code) expect(example.language).toBe("python");
      }
    }
  });
});

describe("library content: original wording", () => {
  // Authorship is the real guarantee (docs/library-curation.md); this catches the telltale
  // signs of pasted problem statements and editorials.
  const PASTED =
    /Example \d:|Constraints:|\bInput:|\bOutput:|\bGiven an? (array|string|integer|list)\b|leetcode\.com|https?:\/\//i;

  it("holds no problem statement, constraint list or URL", () => {
    for (const { file, markdown } of files) expect(markdown, file).not.toMatch(PASTED);
  });

  it("names problems by name or number only (no long quotes)", () => {
    for (const { file, markdown } of files) {
      const prose = markdown.replace(/```[\s\S]*?```/g, "");
      for (const quote of prose.matchAll(/"([^"\n]{100,})"/g))
        throw new Error(
          `${file}: a long quotation (${quote[1].slice(0, 40)}...). Write it yourself.`,
        );
    }
  });
});

describe("library content: parser", () => {
  const template = `---
slug: x
kind: template
title: X
topic: Stack
summary: s
related: [1]
version: 1
---

## Signals

a

## Time

b

## Space

c

## Pitfalls

d

## Code: One

\`\`\`python
print(1)
\`\`\`
`;

  it("parses a minimal template", () => {
    const item = parseLibraryItem(template);
    expect(item).toMatchObject({ slug: "x", kind: "template", related: [1], isDefault: false });
    expect(item.code).toEqual([{ title: "One", language: "python", code: "print(1)" }]);
    expect(item.body).toMatchObject({ signals: "a", data_structures: null, variations: null });
  });

  it.each([
    [
      "a missing section",
      template.replace("## Pitfalls\n\nd\n\n", ""),
      /missing section: Pitfalls/,
    ],
    ["an unknown section", `${template}\n## Notes\n\nx\n`, /unknown section: Notes/],
    ["an empty section", template.replace("## Space\n\nc", "## Space\n\n"), /empty/],
    [
      "an unknown key",
      template.replace("version: 1", "version: 1\ncolor: red"),
      /unknown front matter key/,
    ],
    ["no code", template.replace(/## Code: One[\s\S]*$/, ""), /code section/],
    ["bad related", template.replace("[1]", "1"), /related must look like/],
    ["no front matter", template.replace(/^---[\s\S]*?---\n/, ""), /front matter/],
    ["a bare code block", template.replace("```python", "```"), /fenced/],
  ])("rejects %s", (_name, text, message) => {
    expect(() => parseLibraryItem(text)).toThrow(message);
  });
});

describe("library content: Python examples run", () => {
  const python = spawnSync("python3", ["--version"]);
  it("has python3 to run them", () => {
    expect(python.status, "python3 must be installed to run the library examples").toBe(0);
  });

  it.each(
    items.filter((item) => item.kind === "template").map((item) => [item.slug, item] as const),
  )("%s: its code runs and passes its checks", (slug, item) => {
    const check = readCheck(slug, CONTENT_DIR);
    expect(check, `content/library/checks/${slug}.py is missing`).not.toBeNull();
    const script = [...item.code.map((example) => example.code), check].join("\n\n");
    // -I: isolated mode, no user site or environment influence.
    const run = spawnSync("python3", ["-I", "-"], {
      input: script,
      encoding: "utf8",
      timeout: 20_000,
    });
    expect(run.stderr, `python failed for ${slug}`).toBe("");
    expect(run.status).toBe(0);
  });

  it("fails when an example is wrong (sanity check of the runner)", () => {
    const run = spawnSync("python3", ["-I", "-"], {
      input: "def f():\n    return 1\nassert f() == 2\n",
      encoding: "utf8",
    });
    expect(run.status).not.toBe(0);
  });

  it("has a check file for no unknown item", () => {
    const slugs = new Set(items.map((item) => item.slug));
    const stray = (readdirSyncSafe() ?? []).filter((name) => !slugs.has(name.replace(/\.py$/, "")));
    expect(stray).toEqual([]);
  });
});

function readdirSyncSafe(): string[] | null {
  try {
    return readdirSync(`${CONTENT_DIR}/checks`);
  } catch {
    return null;
  }
}

describe("library content: the release migration", () => {
  const releases = loadReleases();

  it("exists and matches the Markdown (run `pnpm library:generate` after editing content)", () => {
    expect(releases.length).toBeGreaterThan(0);
    const latest = releases.at(-1);
    expect(latest?.text).toBe(renderRelease(items));
  });

  it("never changes an item's text without bumping its version", () => {
    expect(versionReuse(releases)).toEqual([]);
  });

  it("detects a changed item that kept its version (sanity check of the checker)", () => {
    const tampered = renderRelease(items.map((item) => ({ ...item, summary: `${item.summary}!` })));
    const later = { name: "later_library_content.sql", text: tampered };
    expect(versionReuse([...releases, later])).not.toEqual([]);
  });

  it("is frozen: every release matches the lock, and nothing on origin/main moved", () => {
    expect(lockProblems(releases, loadLock(), lockOnMain())).toEqual([]);
  });

  it("notices a release edited after it was locked (mutation test)", () => {
    const lock = loadLock();
    const [first, ...rest] = releases;
    const edited = { name: first.name, text: first.text.replace("Two Pointers", "Two Pointer") };
    expect(lockProblems([edited, ...rest], lock, null)).toEqual([
      expect.stringContaining("changed after it was locked"),
    ]);
    // A lock entry rewritten to match the edit is caught against the copy on main.
    const forged = { ...lock, [first.name]: sha256(edited.text) };
    expect(lockProblems([edited, ...rest], forged, lock)).toEqual([
      expect.stringContaining("lock entry changed"),
    ]);
    // A new release the generator has not locked is reported.
    const extra = { name: "99999999999999_library_content.sql", text: "x" };
    expect(lockProblems([...releases, extra], lock, null)).toEqual([
      expect.stringContaining("not in the lock"),
    ]);
  });

  it("is idempotent SQL that only replaces older versions", () => {
    const text = releases.at(-1)?.text ?? "";
    expect(text.match(/where public\.library_items\.version < excluded\.version;/g)).toHaveLength(
      items.length,
    );
  });

  it("hashes content, not formatting of the SQL", () => {
    const [first] = items as LibrarySource[];
    expect(itemHash(first)).toBe(itemHash({ ...first }));
    expect(itemHash(first)).not.toBe(itemHash({ ...first, version: first.version + 1 }));
  });
});
