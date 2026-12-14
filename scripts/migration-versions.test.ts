import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Supabase keys applied migrations by the timestamp before the first `_`. Two files with
 * one timestamp pass review apart, then break `supabase start` and every deploy once both
 * are on main. Caught here, in the fast job, instead.
 */
describe("migration versions", () => {
  const files = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((name) =>
    name.endsWith(".sql"),
  );

  it("are unique", () => {
    const byVersion = Map.groupBy(files, (name) => name.split("_")[0]);
    const duplicates = [...byVersion.values()].filter((names) => names.length > 1);
    expect(duplicates).toEqual([]);
  });

  it("are 14-digit timestamps", () => {
    expect(files.filter((name) => !/^\d{14}_/.test(name))).toEqual([]);
  });
});
