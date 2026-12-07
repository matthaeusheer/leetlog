import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Raw grays (ADR 0028): a Tailwind color utility on the gray scale (any variants, opacity
 * suffix) or the scale's CSS variable. Outside tokens.css they must name a role instead, or sit
 * on the allowlist in raw-gray.test.ts.
 */

const PROPERTY =
  "bg|text|border(?:-[trblxyse])?|divide|ring-offset|ring|inset-ring|outline|fill|stroke|placeholder|decoration|caret|accent|shadow|from|via|to";
const CLASS = new RegExp(
  `(?<![^\\s"'\`{(,])(?:[^\\s"'\`:]+:)*!?(?:${PROPERTY})-gray-\\d+(?:/\\d+)?!?(?![\\w-])`,
  "g",
);
const VARIABLE = /var\(\s*--gray-\d+\s*\)|--color-gray-\d+(?![\w-])/g;

export type RawGray = { line: number; token: string };
export type Hit = RawGray & { file: string };
/** `path` is a file or a directory; `token` is the exact token, or "*" for every one. */
export type AllowEntry = { path: string; token: string; reason: string };

export function rawGraysIn(text: string): RawGray[] {
  const found: RawGray[] = [];
  text.split("\n").forEach((content, index) => {
    const hits = [...content.matchAll(CLASS), ...content.matchAll(VARIABLE)];
    hits.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    for (const [token] of hits) found.push({ line: index + 1, token });
  });
  return found;
}

/** Every raw gray in `dir`'s .ts, .tsx and .css files, except tokens.css, this file and tests. */
export function scanRawGrays(dir = "src"): Hit[] {
  const hits: Hit[] = [];
  const walk = (current: string) => {
    for (const name of readdirSync(current).sort()) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (
        /\.(tsx?|css)$/.test(name) &&
        !/\.test\.tsx?$/.test(name) &&
        path !== join("src", "styles", "tokens.css") &&
        path !== join("src", "styles", "raw-gray.ts")
      ) {
        for (const hit of rawGraysIn(readFileSync(path, "utf8"))) hits.push({ file: path, ...hit });
      }
    }
  };
  walk(dir);
  return hits;
}

const covers = (entry: AllowEntry, hit: Hit) =>
  (hit.file === entry.path || hit.file.startsWith(`${entry.path}/`)) &&
  (entry.token === "*" || entry.token === hit.token);

/** Hits no entry allows (`file:line: token`) and entries that allow nothing (`path: token`). */
export function checkRawGrays(hits: Hit[], allowlist: AllowEntry[]) {
  return {
    violations: hits
      .filter((hit) => !allowlist.some((entry) => covers(entry, hit)))
      .map((hit) => `${hit.file}:${hit.line}: ${hit.token}`),
    unused: allowlist
      .filter((entry) => !hits.some((hit) => covers(entry, hit)))
      .map((entry) => `${entry.path}: ${entry.token}`),
  };
}
