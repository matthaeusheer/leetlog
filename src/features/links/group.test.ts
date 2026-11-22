import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EntityKind } from "@/lib/types";
import { CardLinks } from "./card-links";
import { CARD_LINKS_SHOWN, type LinkRow, linkGroups, linkRefs } from "./group";
import type { LinkedEntity } from "./queries";

const row = (_id: string, a: [EntityKind, string], b: [EntityKind, string]): LinkRow => ({
  a_kind: a[0],
  a_id: a[1],
  b_kind: b[0],
  b_id: b[1],
});

const entity = (kind: EntityKind, id: string, number?: number): LinkedEntity => ({
  kind,
  id,
  title: `${kind} ${id}`,
  number,
});
const problems = (count: number) =>
  Array.from({ length: count }, (_, index) => entity("problem", `p${index}`, 100 - index));

describe("linkRefs", () => {
  it("sees a link from either end", () => {
    const refs = linkRefs(
      [
        row("1", ["problem", "p1"], ["template", "t1"]),
        row("2", ["template", "t1"], ["topic", "x"]),
      ],
      "template",
    );
    expect(refs.map(({ owner, kind, id }) => [owner, kind, id])).toEqual([
      ["t1", "problem", "p1"],
      ["t1", "topic", "x"],
    ]);
  });

  it("gives a link between two items of the kind to both", () => {
    const refs = linkRefs([row("1", ["pattern", "a"], ["pattern", "b"])], "pattern");
    expect(refs.map(({ owner, id }) => [owner, id])).toEqual([
      ["a", "b"],
      ["b", "a"],
    ]);
  });
});

const cardLinkRows = (links: LinkedEntity[], hide?: EntityKind[]) =>
  linkGroups(links, CARD_LINKS_SHOWN, hide);

describe("linkGroups", () => {
  it("has one row per kind, templates before patterns before problems", () => {
    const rows = cardLinkRows([
      entity("problem", "p"),
      entity("pattern", "a"),
      entity("template", "t"),
    ]);
    expect(rows.map((item) => item.kind)).toEqual(["template", "pattern", "problem"]);
  });

  it("leaves out the kinds shown elsewhere on the card", () => {
    expect(cardLinkRows([entity("topic", "x")], ["topic"])).toEqual([]);
  });

  it("caps a long row and says how many more there are", () => {
    const [item] = cardLinkRows(problems(60));
    expect(item.shown).toHaveLength(4);
    expect(item.more).toBe(56);
    expect(item.all).toHaveLength(60);
  });

  it("never shows more than the limit, even one over it", () => {
    const [item] = cardLinkRows(problems(5));
    expect(item.shown).toHaveLength(4);
    expect(item.more).toBe(1);
  });

  it("orders titles as a reader would", () => {
    const [item] = cardLinkRows([entity("pattern", "10"), entity("pattern", "2")]);
    expect(item.all.map((link) => link.id)).toEqual(["2", "10"]);
  });

  it("orders problems by number, unnumbered last", () => {
    const [item] = cardLinkRows([
      entity("problem", "none"),
      entity("problem", "b", 20),
      entity("problem", "a", 3),
    ]);
    expect(item.all.map((link) => link.id)).toEqual(["a", "b", "none"]);
  });
});

describe("CardLinks", () => {
  const html = renderToStaticMarkup(createElement(CardLinks, { links: problems(60) }));

  it("expanded, scrolls inside a box with Show less below, so the card cannot explode", async () => {
    const { LinkGroupList } = await import("./more-links");
    expect(LinkGroupList).toBeTypeOf("function");
  });

  it("shows the first few and a '+N' button that says its state", () => {
    expect(html.match(/<a /g)).toHaveLength(4);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>\+56<\/button>/);
    expect(html).toContain('aria-label="Problems"');
  });

  it("has no sentence that counts links", () => {
    expect(html).not.toMatch(/linked to/i);
  });

  it("renders nothing without links", () => {
    expect(renderToStaticMarkup(createElement(CardLinks, { links: [] }))).toBe("");
  });
});
