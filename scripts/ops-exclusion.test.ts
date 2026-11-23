import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Non-comment lines of a root config file, trimmed. */
const lines = (file: string) =>
  readFileSync(file, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );

describe("ops tooling stays out of the product", () => {
  it("is left out of GitHub Release source archives", () => {
    expect(lines(".gitattributes")).toContain("/ops export-ignore");
  });

  it("is left out of Vercel deployments", () => {
    expect(lines(".vercelignore")).toContain("/ops");
  });

  // The root ops folder by a relative or repo-root path; not a nested folder such as docs/ops/.
  const opsPath = /(?<![\w./-])(?:(?:\.\.\/)+|\/)?ops\//;

  it("recognises a path into the ops folder", () => {
    expect(opsPath.test('import links from "../../ops/links-dashboard/links";')).toBe(true);
    expect(opsPath.test('readFileSync("ops/links-dashboard/README.md")')).toBe(true);
    expect(opsPath.test('see "docs/ops/beta-users.sql"')).toBe(false);
  });

  it("is never imported or referenced by the app", () => {
    const offenders = files("src").filter((f) => opsPath.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
