import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * tokens.css resets `--container-*`, so Tailwind's default `max-w-md`, `max-w-2xl`... generate
 * nothing: the element silently has no max width (the 404 page once hugged the left edge).
 */
const UNDEFINED = /\bmax-w-(?:xs|sm|md|lg|xl|[2-7]xl)\b/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx$/.test(name) ? [path] : [];
  });
}

describe("container width utilities", () => {
  it("only uses the named containers from tokens.css", () => {
    const offenders = sources("src").filter((file) => UNDEFINED.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});
