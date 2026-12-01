import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Hover lights a node, its links and labels on the canvas; nothing floats over it (ui-rules).
describe("Graph hover", () => {
  const view = readFileSync("src/features/graph/graph-view.tsx", "utf8");

  it("shows no stats box over the canvas", () => {
    expect(view).not.toMatch(/\{hovered \? \(/);
    expect(view).not.toContain("shadow-popover");
  });

  it("keeps the hover highlight", () => {
    expect(view).toContain("setHovered(node)");
  });
});
