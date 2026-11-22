import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const yml = readFileSync(".github/workflows/export.yml", "utf8");
// Executable text only: comments may mention the old behaviour.
const code = yml
  .split("\n")
  .filter((l) => !l.trim().startsWith("#"))
  .join("\n");

describe("nightly export workflow", () => {
  it("never commits or pushes user data", () => {
    expect(code).not.toMatch(/git (add|commit|push)/);
    expect(code).toMatch(/contents: read/);
    expect(code).not.toMatch(/contents: write/);
  });

  it("writes outside the checkout", () => {
    expect(code).not.toMatch(/to 'exports\//);
    expect(code).toContain("$RUNNER_TEMP");
  });

  it("excludes the demo user from every exported table", () => {
    const calls = code.match(/^\s*export_query \w+/gm) ?? [];
    expect(calls.length).toBe(7);
    const exclusions =
      code.match(/where not exists \(select 1 from public\.profiles d where d\.is_demo/g) ?? [];
    expect(exclusions.length).toBe(7);
  });

  it("uploads a short-retention artifact, encrypted when a key exists", () => {
    expect(code).toMatch(/actions\/upload-artifact@/);
    expect(code).toMatch(/retention-days: 14/);
    expect(code).toContain("BACKUP_AGE_RECIPIENT");
    expect(code).toMatch(/age -r/);
  });

  it("refuses to upload plain CSV from a public repository", () => {
    expect(code).toContain("github.event.repository.private");
  });

  it("keeps the database alive before exporting", () => {
    expect(code.indexOf("select 1;")).toBeGreaterThan(-1);
    expect(code.indexOf("select 1;")).toBeLessThan(code.indexOf("export_query attempts"));
  });
});
