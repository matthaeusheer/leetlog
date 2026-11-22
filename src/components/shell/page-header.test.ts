import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListPageHeader } from "./page-header";
import { CardListSkeleton, GraphSkeleton, TrackerSkeleton } from "./skeletons";

/** The part of the title row before the actions: everything that decides where the title is. */
const titleRow = (html: string) => {
  const found = /<header[^>]*><div[^>]*><div[^>]*><h1[^>]*>/.exec(html);
  if (!found) throw new Error("no page header");
  return found[0];
};
const expected = titleRow(renderToStaticMarkup(createElement(ListPageHeader, { title: "X" })));

describe("page header", () => {
  it.each([
    ["Tracker", () => createElement(TrackerSkeleton)],
    ["Templates and Patterns", () => createElement(CardListSkeleton, { title: "Templates" })],
    ["Graph", () => createElement(GraphSkeleton)],
  ])("is the same on %s while it loads", (_page, render) => {
    expect(titleRow(renderToStaticMarkup(render()))).toBe(expected);
  });

  it("has a fixed height and does not wrap, so actions never move the search field", () => {
    const html = renderToStaticMarkup(
      createElement(ListPageHeader, { title: "X", actions: "actions" }),
    );
    expect(titleRow(html)).toBe(expected);
    expect(expected).toContain("h-16");
    expect(expected).not.toContain("flex-wrap");
  });

  // Positions are measured in the browser by scripts/header-check.mjs.
  it.each([
    "src/features/tracker/tracker-view.tsx",
    "src/features/knowledge/knowledge-list.tsx",
    "src/features/graph/graph-view.tsx",
  ])("%s uses it and has no title of its own", (path) => {
    const source = readFileSync(join(process.cwd(), path), "utf8");
    expect(source).toContain("<ListPageHeader");
    expect(source).not.toContain("<h1");
  });
});
