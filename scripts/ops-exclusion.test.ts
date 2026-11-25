import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Non-comment lines of a root config file, trimmed. */
const lines = (file: string) =>
  readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

/** Source files under a folder (data such as JSON and SVG cannot import anything). */
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.[cm]?[jt]sx?$/.test(e.name) ? [path] : [];
  });

describe("ops tooling stays out of the product", () => {
  it("is left out of GitHub Release source archives", () => {
    expect(lines(".gitattributes")).toContain("/ops export-ignore");
  });

  it("is left out of Vercel deployments", () => {
    expect(lines(".vercelignore")).toContain("/ops");
  });

  // The root ops folder as a quoted or relative path (or path segment); not a nested
  // folder such as docs/ops/, and not an app route such as "/ops/x".
  const opsPath = /(?:["'`]|\.\.?\/)(?:\.\.\/)*ops(?:\/|["'`])/;

  it.each([
    'import links from "../../ops/links-dashboard/links";',
    'import links from "../../ops";',
    'readFileSync("./ops/links-dashboard/README.md")',
    'readFileSync("ops/links-dashboard/README.md")',
    'join(process.cwd(), "ops", "links-dashboard")',
  ])("recognises a path into the ops folder: %s", (line) => {
    expect(opsPath.test(line)).toBe(true);
  });

  it.each(['see "docs/ops/beta-users.sql"', 'redirect("/ops/settings")', "const devops = 1;"])(
    "ignores what is not the ops folder: %s",
    (line) => {
      expect(opsPath.test(line)).toBe(false);
    },
  );

  it("is never imported or referenced by the app", () => {
    const offenders = sources("src").filter((f) => opsPath.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
