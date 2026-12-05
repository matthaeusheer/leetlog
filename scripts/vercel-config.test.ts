import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { regions?: string[] };

describe("vercel.json", () => {
  // Both Supabase projects (Production and Test) are in Frankfurt (eu-central-1):
  // functions anywhere else cross the Atlantic on every query.
  it("runs functions in Frankfurt, next to the database", () => {
    expect(config.regions).toEqual(["fra1"]);
  });
});
