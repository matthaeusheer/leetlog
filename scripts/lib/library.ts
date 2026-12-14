import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type LibrarySource, parseLibraryItem } from "../../src/lib/library/content";

/**
 * The Library's content pipeline (docs/library-curation.md): Markdown in content/library/*.md is
 * parsed, validated by scripts/lib/library.test.ts, and rendered into a migration that upserts
 * the rows of `library_items`. Production applies migrations only, so a content change is a
 * reviewed migration like any other.
 */

const root = fileURLToPath(new URL("../../", import.meta.url));
export const CONTENT_DIR = join(root, "content/library");
export const MIGRATIONS_DIR = join(root, "supabase/migrations");
export const RELEASE_SUFFIX = "_library_content.sql";
/** The release this PR added; later content changes add a new release instead (see the curation doc). */
export const FIRST_RELEASE = "20261226000001";

export type LibraryFile = { file: string; source: LibrarySource; markdown: string };

export function loadLibrary(dir = CONTENT_DIR): LibraryFile[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const markdown = readFileSync(join(dir, name), "utf8");
      try {
        return { file: name, source: parseLibraryItem(markdown), markdown };
      } catch (error) {
        throw new Error(`${name}: ${(error as Error).message}`);
      }
    });
}

/** The Python check next to an item (content/library/checks/<slug>.py), when there is one. */
export function readCheck(slug: string, dir = CONTENT_DIR): string | null {
  try {
    return readFileSync(join(dir, "checks", `${slug}.py`), "utf8");
  } catch {
    return null;
  }
}

/** A short fingerprint of an item's content: the same text and version always give the same one. */
export function itemHash(source: LibrarySource): string {
  return createHash("sha256").update(JSON.stringify(source)).digest("hex").slice(0, 16);
}

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;

function renderItem(source: LibrarySource): string {
  const values = [
    quote(source.slug),
    quote(source.kind),
    quote(source.title),
    quote(source.summary),
    quote(source.topic),
    `${quote(JSON.stringify(source.body))}::jsonb`,
    `${quote(JSON.stringify(source.code))}::jsonb`,
    `array[${source.related.join(", ")}]::int[]`,
    String(source.version),
    String(source.isDefault),
    String(source.published),
  ];
  return [
    `-- item: ${source.slug} v${source.version} ${itemHash(source)}`,
    "insert into public.library_items",
    "  (slug, kind, title, summary, topic, body, code, related_leetcode, version, is_default, published)",
    `values (${values.join(", ")})`,
    "on conflict (slug) do update set",
    "  kind = excluded.kind, title = excluded.title, summary = excluded.summary, topic = excluded.topic,",
    "  body = excluded.body, code = excluded.code, related_leetcode = excluded.related_leetcode,",
    "  version = excluded.version, is_default = excluded.is_default, published = excluded.published,",
    "  updated_at = now()",
    "where public.library_items.version < excluded.version;",
  ].join("\n");
}

/** The whole release file for the current content. Generated: never edit it by hand. */
export function renderRelease(items: LibrarySource[]): string {
  const sorted = [...items].sort((first, second) => first.slug.localeCompare(second.slug));
  return [
    "-- ---------------------------------------------------------------------------",
    "-- Library content, GENERATED from content/library/*.md by `pnpm library:generate`.",
    "-- Do not edit by hand: a test fails when this file differs from the Markdown.",
    "-- Idempotent: an item is replaced only by a higher version, so a release that repeats",
    "-- older items is harmless. Changing an item's text means bumping its `version`.",
    "-- See docs/library-curation.md.",
    "-- ---------------------------------------------------------------------------",
    "",
    sorted.map(renderItem).join("\n\n"),
    "",
  ].join("\n");
}

/** Release migrations, oldest first, as { name, text }. */
export function loadReleases(dir = MIGRATIONS_DIR): { name: string; text: string }[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(RELEASE_SUFFIX))
    .sort()
    .map((name) => ({ name, text: readFileSync(join(dir, name), "utf8") }));
}

/** `-- item: slug vN hash` lines of a release file. */
export function releaseItems(text: string): { slug: string; version: number; hash: string }[] {
  return [...text.matchAll(/^-- item: (\S+) v(\d+) (\w+)$/gm)].map((match) => ({
    slug: match[1],
    version: Number(match[2]),
    hash: match[3],
  }));
}

/** Items that reuse a (slug, version) with different content across releases. */
export function versionReuse(releases: { name: string; text: string }[]): string[] {
  const seen = new Map<string, string>();
  const problems: string[] = [];
  for (const release of releases)
    for (const { slug, version, hash } of releaseItems(release.text)) {
      const key = `${slug}@${version}`;
      const before = seen.get(key);
      if (before !== undefined && before !== hash)
        problems.push(`${slug} v${version} changed in ${release.name} without a new version`);
      seen.set(key, hash);
    }
  return problems;
}
