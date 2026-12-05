import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FULL_RANGE, inRange, LATIN_RANGE, parseRange } from "./ranges";
import { woff2CodePoints } from "./woff2-cmap";

const root = join(import.meta.dirname, "../../..");
const latinPairs = parseRange(LATIN_RANGE);
const fullPairs = parseRange(FULL_RANGE);
const hex = (codePoint: number) => `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;

/** Characters in source that are never rendered: only matched and stripped from text. */
const NEVER_RENDERED: [number, number][] = [
  [0x0300, 0x036f], // fuzzy.ts: strips combining marks after NFKD
  [0x27e6, 0x27e7], // highlight.ts: the search RPC's ⟦ ⟧ markers
  [0x3164, 0x3164], // library/clean-cases.ts: invisible filler
];

function uiSources() {
  return ["src", "content"].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
      .filter((path) => /\.(tsx?|css|md|json)$/.test(path) && !/\.test\.tsx?$/.test(path))
      .map((path) => ({
        path: join(dir, path),
        text: readFileSync(join(root, dir, path), "utf8"),
      })),
  );
}

const FACES = [
  { name: "sans", subset: "geist-sans-latin.woff2", fullFile: "geist-sans/Geist-Variable.woff2" },
  {
    name: "mono",
    subset: "geist-mono-latin.woff2",
    fullFile: "geist-mono/GeistMono-Variable.woff2",
  },
];
const geistFile = (path: string) => readFileSync(join(root, "node_modules/geist/dist/fonts", path));

describe("Geist subset", () => {
  it("covers every non-ASCII character the UI source uses", () => {
    const outside = uiSources().flatMap(({ path, text }) =>
      [...new Set(text)]
        .map((char) => char.codePointAt(0) ?? 0)
        .filter((c) => c > 0x7f && !/\p{Emoji_Presentation}/u.test(String.fromCodePoint(c)))
        .filter((c) => !inRange(latinPairs, c) && !inRange(NEVER_RENDERED, c))
        .map((c) => `${path}: ${hex(c)} ${String.fromCodePoint(c)}`),
    );
    expect(outside).toEqual([]);
  });

  it.each(FACES)("$name subset holds exactly Geist's glyphs inside the range", (face) => {
    const subset = woff2CodePoints(readFileSync(join(import.meta.dirname, face.subset)));
    expect(subset.has(0x2192)).toBe(true);
    const expected = [...woff2CodePoints(geistFile(face.fullFile))].filter((c) =>
      inRange(latinPairs, c),
    );
    expect([...subset].sort((a, b) => a - b).map(hex)).toEqual(
      expected.sort((a, b) => a - b).map(hex),
    );
  });

  it.each(FACES)("$name full face serves every Geist glyph the subset lacks", (face) => {
    const missing = [...woff2CodePoints(geistFile(face.fullFile))]
      .filter((c) => !inRange(latinPairs, c) && !inRange(fullPairs, c))
      .map(hex);
    expect(missing).toEqual([]);
  });
});

describe("fonts.ts", () => {
  it("declares the shared ranges: subset faces first, full faces after", () => {
    const source = readFileSync(join(import.meta.dirname, "fonts.ts"), "utf8");
    const declared = [...source.matchAll(/prop: "unicode-range",\s*value:\s*"([^"]*)"/g)].map(
      (match) => match[1],
    );
    expect(declared).toEqual([LATIN_RANGE, LATIN_RANGE, FULL_RANGE, FULL_RANGE]);
  });

  it("leaves fallbacks to the full faces, so a subset never hides them", () => {
    const source = readFileSync(join(import.meta.dirname, "fonts.ts"), "utf8");
    const calls = source.split("localFont(").slice(1, 3);
    for (const call of calls) {
      expect(call).toContain("adjustFontFallback: false");
      expect(call).not.toContain("fallback: [");
    }
  });
});
