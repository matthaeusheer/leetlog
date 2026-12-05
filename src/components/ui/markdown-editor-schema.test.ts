import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { describe, expect, it } from "vitest";
import { parseLibraryItem } from "@/lib/library/content";
import { PATTERNS, TEMPLATES } from "../../../scripts/lib/seed/knowledge";
import { REFLECTIONS, TOPIC_NOTES } from "../../../scripts/lib/seed/reflections";
import { canEditLive, parseMarkdown, serializeMarkdown } from "./markdown-editor-schema";

/** What every reader shows: the app's renderer (GFM), whitespace between tags ignored. */
const rendered = (markdown: string) =>
  renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkGfm] }, markdown))
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .trim();

const roundTrip = (markdown: string) => serializeMarkdown(parseMarkdown(markdown));

describe("Markdown round trip", () => {
  it("keeps bold, italics and inline code", () => {
    const note = "Use **two pointers** and *never* restart `left`.";
    expect(rendered(roundTrip(note))).toBe(rendered(note));
  });

  it("writes nested bullets with two-space indents", () => {
    const note = "* Shrink while\n    * the window repeats\n        * a letter\n* Grow otherwise";
    expect(roundTrip(note)).toBe(
      "- Shrink while\n  - the window repeats\n    - a letter\n- Grow otherwise",
    );
    expect(rendered(roundTrip(note))).toBe(rendered(note));
  });

  it("keeps an empty field empty", () => {
    expect(roundTrip("")).toBe("");
  });

  const notes: Record<string, string> = {
    link: "See [the editorial](https://leetcode.com/problems/two-sum/) and https://neetcode.io.",
    "ordered list": "1. Sort\n2. Sweep\n   - keep the max\n   - drop stale ends\n3. Return",
    "lines and paragraphs": "First try: TLE.\nSecond try: sorted first.\n\nNext time **draw it**.",
    "code fence": "Loop:\n\n```python\nwhile lo < hi:\n    mid = (lo + hi) // 2\n```",
    "mixed marks": "***Both*** and ~~wrong~~, `a*b` stays code, 2 * 3 * 4 stays text.",
    quote: "> Read the constraints first.\n\nThen pick the structure.",
    "plus bullets": "+ one\n+ two\n  + nested",
    "escaped characters": "Use a\\_b and 5 \\* 3, not _emphasis_.",
  };
  it.each(Object.entries(notes))("keeps the meaning of a note: %s", (_name, note) => {
    expect(rendered(roundTrip(note))).toBe(rendered(note));
  });

  it("is stable: a second round trip changes nothing", () => {
    for (const note of Object.values(notes)) {
      expect(roundTrip(roundTrip(note))).toBe(roundTrip(note));
    }
  });

  const dir = join(process.cwd(), "content/library");
  const fields = readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => {
      const { body } = parseLibraryItem(readFileSync(join(dir, file), "utf8"));
      return Object.entries(body)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string" && !!entry[1])
        .map(([key, text]) => [`${file} ${key}`, text] as const);
    });
  it.each(fields)("keeps the meaning of Library %s", (_name, text) => {
    expect(canEditLive(text)).toBe(true);
    expect(rendered(roundTrip(text))).toBe(rendered(text));
  });

  // The seed text, as the seed writes it (lists as "- " lines, scripts/lib/seed/render.ts).
  const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
  const seed = [
    ...Object.values(REFLECTIONS).flat(),
    ...Object.values(TOPIC_NOTES).flat(),
    ...PATTERNS.flatMap((pattern) => [pattern.rule, pattern.why, pattern.example, pattern.trap]),
    ...TEMPLATES.flatMap((template) => [
      bullets(template.signals),
      bullets(template.dataStructures),
      template.time,
      template.space,
      bullets(template.variations),
      bullets(template.pitfalls),
    ]),
  ].filter(Boolean);
  it("keeps the meaning of every seed text", () => {
    expect(seed.length).toBeGreaterThan(100);
    for (const text of seed) {
      expect(canEditLive(text)).toBe(true);
      expect(rendered(roundTrip(text))).toBe(rendered(text));
    }
  });
});

describe("serialising what was typed", () => {
  it("drops empty paragraphs instead of writing &nbsp;", () => {
    const paragraph = (text?: string) =>
      text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" };
    const typed = [
      paragraph(),
      paragraph("a"),
      paragraph(),
      paragraph(),
      paragraph("b"),
      paragraph(),
    ];
    expect(serializeMarkdown({ type: "doc", content: typed })).toBe("a\n\nb");
    expect(serializeMarkdown({ type: "doc", content: [paragraph()] })).toBe("");
  });
});

describe("canEditLive", () => {
  it.each([
    ["a table", "| a | b |\n|---|---|\n| 1 | 2 |"],
    ["raw HTML", "Use <b>this</b>"],
    ["an HTML block", "<details>\nhidden\n</details>"],
    ["a task list", "- [ ] task\n- [x] done"],
    ["an image", "![graph](https://example.com/g.png)"],
    ["a link reference", "See [the docs][1].\n\n[1]: https://example.com"],
  ])("keeps %s out of the live editor", (_name, text) => {
    expect(canEditLive(text)).toBe(false);
  });

  it("takes everything the live editor models", () => {
    expect(canEditLive("")).toBe(true);
    expect(
      canEditLive(
        "**a** *b* `c` [d](https://e.com) ~~f~~\n\n- g\n  - h\n\n1. i\n\n> j\n\n# k\n\n---\n\n```py\nx\n```",
      ),
    ).toBe(true);
    expect(canEditLive("2 < 3 and a -> b")).toBe(true);
  });
});
