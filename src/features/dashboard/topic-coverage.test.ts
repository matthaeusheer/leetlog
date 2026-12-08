import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TopicCoverage as Topic } from "./queries";
import { TopicCoverage } from "./topic-coverage";

const topics = (count: number): Topic[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `t${index}`,
    name: `Topic ${index}`,
    hue: null,
    position: index,
    clean: 1,
    assisted: 0,
    total: 4,
  }));

const render = (count: number) =>
  renderToStaticMarkup(createElement(TopicCoverage, { topics: topics(count) }));

const rows = (html: string) => html.match(/<a [^>]*>/g) ?? [];

describe("TopicCoverage", () => {
  it("below xl hides every topic after the sixth, with CSS so there is no flash", () => {
    const html = render(8);
    const links = rows(html);
    expect(links).toHaveLength(8);
    expect(links.slice(0, 6).every((link) => !link.includes("max-xl:hidden"))).toBe(true);
    expect(links.slice(6).every((link) => link.includes("max-xl:hidden"))).toBe(true);
  });

  it("ends with Show all N, collapsed and hidden from xl", () => {
    const html = render(8);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>Show all 8<\/button>/);
    expect(html).toMatch(/<button[^>]*class="[^"]*xl:hidden/);
    expect(html.lastIndexOf("<button")).toBeGreaterThan(html.lastIndexOf("<a "));
  });

  it("has no button when six or fewer topics fit", () => {
    const html = render(6);
    expect(html).not.toContain("<button");
    expect(html).not.toContain("max-xl:hidden");
  });

  it("has two fills: alone, and with help or imported", () => {
    const html = render(2);
    expect(html).toContain("With help or imported");
    expect(html).not.toContain(">Imported<");
    expect(html).not.toContain("bg-gray-8");
  });
});
