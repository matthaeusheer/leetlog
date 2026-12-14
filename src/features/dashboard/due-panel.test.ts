import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DuePanel } from "./due-panel";
import type { DueItem } from "./queries";

const item = (id: string, dueOn: string): DueItem => ({
  kind: "problem",
  id,
  problemId: `p-${id}`,
  title: `Problem ${id}`,
  reason: "redo",
  dueOn,
  difficulty: "Medium",
  number: 1,
});

const render = (items: DueItem[]) =>
  renderToStaticMarkup(createElement(DuePanel, { items, today: "2026-12-08" }));

describe("Dashboard Redo", () => {
  it("lists due and upcoming redo dates, as compact dates like Recent", () => {
    const html = render([
      item("a", "2026-11-09"),
      item("b", "2026-12-10"),
      item("c", "2027-01-04"),
    ]);
    expect(html).toContain(">09.11.<");
    expect(html).toContain(">10.12.<");
    expect(html).toContain(">04.01.2027<");
  });

  it("highlights due dates (today included) like the Tracker, not upcoming ones", () => {
    const html = render([item("a", "2026-12-08"), item("b", "2026-12-09")]);
    const [due, upcoming] = html.split("<li").slice(1);
    expect(due).toContain("text-warning");
    expect(upcoming).not.toContain("text-warning");
  });

  it("keeps the empty state", () => {
    expect(render([])).toContain("Nothing to redo.");
  });
});
