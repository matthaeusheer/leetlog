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

  it("excludes the demo user and the personas from every exported table", () => {
    const calls = code.match(/^\s*export_query \w+/gm) ?? [];
    expect(calls.length).toBe(7);
    const exclusions =
      code.match(
        /where not exists \(select 1 from public\.profiles d where d\.is_demo and d\.user_id = (\w+)\.user_id\) and \1\.user_id::text not like 'd0000000-0000-4000-8000-%'/g,
      ) ?? [];
    expect(exclusions.length).toBe(7);
  });

  it("exports Production, keeps Test alive, and ships dark with the deploy pipeline", () => {
    expect(code).toMatch(/keep-alive:[\s\S]*?environment: test/);
    expect(code).toMatch(/\n {2}export:[\s\S]*?environment: production/);
    expect(code.match(/vars\.DEPLOY_ENABLED == 'true'/g)?.length).toBe(2);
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

  it("pings the Test database in its own job, not the one that exports", () => {
    expect(code.indexOf("select 1;")).toBeGreaterThan(-1);
    expect(code.indexOf("select 1;")).toBeLessThan(code.indexOf("\n  export:"));
  });
});
