/**
 * Library items are written as Markdown files with front matter (content/library/*.md, see
 * docs/library-curation.md). This module turns one file into the shape stored in `library_items`.
 * Pure: reading the directory, validating against the catalog and writing SQL live in
 * scripts/lib/library.ts.
 */

export type LibraryKind = "template" | "pattern";

export type TemplateBody = {
  signals: string;
  data_structures: string | null;
  time_complexity: string;
  space_complexity: string;
  variations: string | null;
  pitfalls: string;
};

export type PatternBody = {
  section: string | null;
  rule: string;
  why: string;
  example: string;
  trap: string;
};

export type LibraryCode = { title: string; language: string; code: string };

export type LibrarySource = {
  slug: string;
  kind: LibraryKind;
  title: string;
  topic: string;
  summary: string;
  /** LeetCode numbers of the problems the idea is practised on: they decide the Unlock. */
  related: number[];
  version: number;
  /** One Template and one Pattern are the defaults every new user gets. */
  isDefault: boolean;
  published: boolean;
  body: TemplateBody | PatternBody;
  code: LibraryCode[];
};

const TEMPLATE_SECTIONS: Record<string, { key: keyof TemplateBody; required: boolean }> = {
  Signals: { key: "signals", required: true },
  "Data structures": { key: "data_structures", required: false },
  Time: { key: "time_complexity", required: true },
  Space: { key: "space_complexity", required: true },
  Variations: { key: "variations", required: false },
  Pitfalls: { key: "pitfalls", required: true },
};

const PATTERN_SECTIONS: Record<string, { key: keyof PatternBody; required: boolean }> = {
  Rule: { key: "rule", required: true },
  Why: { key: "why", required: true },
  Example: { key: "example", required: true },
  Trap: { key: "trap", required: true },
};

const KEYS = [
  "slug",
  "kind",
  "title",
  "topic",
  "summary",
  "related",
  "version",
  "default",
  "published",
];
const PATTERN_KEYS = ["section"];

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SUMMARY_MAX = 120;

function frontMatter(source: string): { data: Map<string, string>; rest: string } {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
  if (!match) throw new Error("missing front matter (--- block) at the top");
  const data = new Map<string, string>();
  for (const line of match[1].split("\n")) {
    if (!line.trim()) continue;
    const colon = line.indexOf(":");
    if (colon < 1) throw new Error(`front matter line is not "key: value": ${line}`);
    const key = line.slice(0, colon).trim();
    if (data.has(key)) throw new Error(`front matter key twice: ${key}`);
    data.set(key, line.slice(colon + 1).trim());
  }
  return { data, rest: source.slice(match[0].length) };
}

function numbers(value: string): number[] {
  const match = /^\[(.*)\]$/.exec(value);
  if (!match) throw new Error(`related must look like [1, 2, 3], got "${value}"`);
  const list = match[1]
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map(Number);
  if (list.some((number) => !Number.isInteger(number) || number < 1))
    throw new Error("related holds LeetCode numbers (positive integers)");
  return list;
}

function flag(value: string | undefined, name: string, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (value !== "true" && value !== "false") throw new Error(`${name} must be true or false`);
  return value === "true";
}

/** The single fenced block of a `## Code: title` section. */
function codeOf(title: string, text: string): LibraryCode {
  const match = /^```(\w+)\n([\s\S]*?)\n```$/.exec(text.trim());
  if (!match) throw new Error(`"Code: ${title}" must hold exactly one fenced code block`);
  return { title, language: match[1], code: match[2] };
}

/** Parses one library file. Throws an Error that names what is wrong. */
export function parseLibraryItem(source: string): LibrarySource {
  const { data, rest } = frontMatter(source.replace(/\r\n/g, "\n"));
  const kind = data.get("kind");
  if (kind !== "template" && kind !== "pattern")
    throw new Error("kind must be template or pattern");
  const allowed = new Set([...KEYS, ...(kind === "pattern" ? PATTERN_KEYS : [])]);
  for (const key of data.keys())
    if (!allowed.has(key)) throw new Error(`unknown front matter key: ${key}`);
  const need = (key: string) => {
    const value = data.get(key);
    if (!value) throw new Error(`front matter needs ${key}`);
    return value;
  };
  const version = Number(need("version"));
  if (!Number.isInteger(version) || version < 1)
    throw new Error("version is a whole number from 1");

  const sections = new Map<string, string>();
  const parts = `\n${rest}`.split(/\n## /).slice(1);
  if (!parts.length) throw new Error("no ## sections");
  for (const part of parts) {
    const newline = part.indexOf("\n");
    const heading = (newline < 0 ? part : part.slice(0, newline)).trim();
    const text = newline < 0 ? "" : part.slice(newline + 1).trim();
    if (sections.has(heading)) throw new Error(`section twice: ${heading}`);
    sections.set(heading, text);
  }

  const known = kind === "template" ? TEMPLATE_SECTIONS : PATTERN_SECTIONS;
  const body: Record<string, string | null> = {};
  const code: LibraryCode[] = [];
  for (const [heading, text] of sections) {
    if (heading.startsWith("Code: ")) {
      if (kind !== "template") throw new Error("only a template has code sections");
      code.push(codeOf(heading.slice("Code: ".length).trim(), text));
      continue;
    }
    const spec = (known as Record<string, { key: string }>)[heading];
    if (!spec) throw new Error(`unknown section: ${heading}`);
    if (!text) throw new Error(`section is empty: ${heading}`);
    body[spec.key] = text;
  }
  for (const [heading, spec] of Object.entries(known)) {
    if (!(spec.key in body)) {
      if (spec.required) throw new Error(`missing section: ${heading}`);
      body[spec.key] = null;
    }
  }
  if (kind === "template" && !code.length) throw new Error("a template needs 1 to 3 code sections");
  if (code.length > 3) throw new Error("at most 3 code sections");
  if (kind === "pattern") body.section = data.get("section") ?? null;

  return {
    slug: need("slug"),
    kind,
    title: need("title"),
    topic: need("topic"),
    summary: need("summary"),
    related: numbers(need("related")),
    version,
    isDefault: flag(data.get("default"), "default", false),
    published: flag(data.get("published"), "published", true),
    body: body as TemplateBody | PatternBody,
    code,
  };
}
