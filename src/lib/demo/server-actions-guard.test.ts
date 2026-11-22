import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every Server Action is a public endpoint that can write. In demo mode the
 * database refuses writes anyway, but each action must also call
 * `requireWritableUser()` so the visitor gets a friendly message. This test
 * fails when an exported function in a "use server" file neither calls it nor
 * is on the read-only allowlist below. Review before adding to the allowlist:
 * an entry must not write.
 */
const READ_ONLY = new Set(["searchAll", "getLinks", "searchEntities"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.") ? [path] : [];
  });
}

const serverFiles = sourceFiles(join(process.cwd(), "src")).filter((path) =>
  /^\s*(?:\/\/.*\n|\/\*[\s\S]*?\*\/\s*)*["']use server["']/.test(readFileSync(path, "utf8")),
);

/** Exported functions of a file with their source text (up to the next export). */
function exportedFunctions(source: string): { name: string; body: string }[] {
  const pattern = /^export\s+(?:async\s+)?(?:function\s+(\w+)|const\s+(\w+)\s*=)/gm;
  const found = [...source.matchAll(pattern)];
  return found.map((match, index) => ({
    name: (match[1] ?? match[2]) as string,
    body: source.slice(match.index, found[index + 1]?.index ?? source.length),
  }));
}

describe("Server Actions and the demo", () => {
  it("finds the use-server files", () => {
    expect(serverFiles.length).toBeGreaterThanOrEqual(7);
  });

  it("detects an unguarded export (sanity check of the checker)", () => {
    const [fn] = exportedFunctions("export async function x() {\n  return 1;\n}\n");
    expect(fn?.body.includes("requireWritableUser(")).toBe(false);
  });

  it.each(
    serverFiles.map((path) => [path.slice(process.cwd().length + 1), path]),
  )("%s guards every write", (_label, path) => {
    const source = readFileSync(path as string, "utf8");
    const unguarded = exportedFunctions(source)
      .filter((fn) => !READ_ONLY.has(fn.name) && !fn.body.includes("requireWritableUser("))
      .map((fn) => fn.name);
    expect(unguarded).toEqual([]);
  });

  it("keeps the read-only allowlist free of stale or writing entries", () => {
    const all = serverFiles.flatMap((path) => exportedFunctions(readFileSync(path, "utf8")));
    for (const name of READ_ONLY) {
      const fn = all.find((candidate) => candidate.name === name);
      expect(fn, `${name} no longer exists`).toBeDefined();
      expect(fn?.body, `${name} writes`).not.toMatch(
        /\.(insert|update|upsert|delete)\(|\.rpc\(\s*["'](?!search)/,
      );
    }
  });
});
