import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
const panel = readFileSync("extension/src/panel/panel.css", "utf8");

/** The custom properties a token's value reads with `var(…)`. */
function varsOf(token: string): string[] {
  const value = tokens.match(new RegExp(`${token}:([^;]+);`))?.[1] ?? "";
  return [...value.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]);
}

describe("the Log panel's fonts", () => {
  it("defines every variable LeetLog's font stacks read, so they stay valid (no serif)", () => {
    const vars = [...varsOf("--font-sans"), ...varsOf("--font-mono")];
    expect(vars.length).toBeGreaterThan(0);
    for (const name of vars) expect(panel).toMatch(new RegExp(`${name}:\\s*"Geist`));
  });
});
