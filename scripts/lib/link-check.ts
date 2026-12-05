/**
 * The links LeetLog shows (every `href` in app code) and whether they lead somewhere: internal ones
 * to a route of the app, external ones to a page that answers. Used by scripts/check-links.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

export type FoundLink = { href: string; file: string; line: number };

/** `href="…"`, `href: "…"`, `href={"…"}` with a literal value; templates and variables are not links we can check. */
const HREF = /\bhref(?:=\{?|:\s*)["'`]([^"'`$]+)["'`]/g;

/** Every literal href in `.ts`/`.tsx` files under `dir`, tests left out. */
export function findLinks(dir: string, root = dir): FoundLink[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findLinks(path, root);
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return [];
    return readFileSync(path, "utf8")
      .split("\n")
      .flatMap((text, index) =>
        [...text.matchAll(HREF)].map((match) => ({
          href: match[1] as string,
          file: relative(root, path),
          line: index + 1,
        })),
      );
  });
}

/** The app's routes as segment patterns: groups `(x)` dropped; `[x]`, `[...x]`, `[[...x]]` kept. */
export function appRoutes(appDir: string): string[][] {
  const routes: string[][] = [];
  const walk = (dir: string, segments: string[]) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name.startsWith("_")) continue; // private folders
        const group = /^\(.*\)$/.test(entry.name);
        walk(join(dir, entry.name), group ? segments : [...segments, entry.name]);
      } else if (/^(page|route)\.tsx?$/.test(entry.name)) {
        routes.push(segments);
      }
    }
  };
  walk(appDir, []);
  return routes;
}

/** Whether `path` (no query, no hash) is served by one of `routes`. */
export function matchesRoute(path: string, routes: string[][]): boolean {
  const parts = path.split("/").filter(Boolean);
  return routes.some((route) => {
    for (let index = 0; index < route.length; index++) {
      const segment = route[index] as string;
      if (/^\[\[\.\.\..+\]\]$/.test(segment)) return true;
      if (/^\[\.\.\..+\]$/.test(segment)) return parts.length > index;
      if (index >= parts.length) return false;
      if (/^\[.+\]$/.test(segment)) continue;
      if (segment !== parts[index]) return false;
    }
    return parts.length === route.length;
  });
}

export type LinkKind = "internal" | "external" | "skip";

/** What to check: app paths, http(s) pages; anchors, mail and placeholders are skipped. */
export function linkKind(href: string): LinkKind {
  if (href.startsWith("/") && !href.startsWith("//")) return "internal";
  if (/^https?:\/\//.test(href)) return "external";
  return "skip";
}

/** The path of an internal href, query and hash dropped. */
export const pathOf = (href: string) => href.split(/[?#]/)[0] as string;

/**
 * A page's answer, judged: gone (404, 410) or failing (5xx) is broken; a refusal of automated
 * visitors (401, 403, 429) only a warning, as the page is likely there for a person.
 */
export function judgeStatus(status: number): "ok" | "warn" | "broken" {
  if (status >= 200 && status < 400) return "ok";
  if (status === 401 || status === 403 || status === 429) return "warn";
  return "broken";
}
