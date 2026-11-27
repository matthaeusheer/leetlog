import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FilterBar } from "@/components/ui/filter-bar";
import { Section } from "./knowledge-list";

const noop = () => {};

describe("Topic section header", () => {
  const html = renderToStaticMarkup(
    createElement(
      Section,
      {
        section: {
          key: "arrays",
          topic: { id: "arrays", name: "Arrays", hue: 3 },
          items: [1, 2, 3],
        },
        open: true,
        onToggle: noop,
      } as never,
      "cards",
    ),
  );

  it("shows the Topic name without a count or a colour dot", () => {
    expect(html).toContain("Arrays");
    expect(html).not.toContain("tabular-nums");
    expect(html).not.toContain("tint-solid");
    expect(html).not.toContain("rounded-full");
    expect(html.replace(/<[^>]+>/g, "")).toBe("Arrayscards");
  });
});

describe("Filter bar search field", () => {
  const html = renderToStaticMarkup(
    createElement(FilterBar, {
      search: {
        value: "",
        onChange: noop,
        label: "Search templates",
        placeholder: "Search templates...",
      },
      fields: [
        {
          id: "topics",
          label: "Topic",
          active: false,
          connector: "is",
          summary: "…",
          editor: null,
        },
      ],
      editing: null,
      onEditingChange: noop,
      pending: [],
      onPendingChange: noop,
      onRemove: noop,
      onClear: noop,
      summary: null,
    }),
  );

  it("reads as a search field: bordered, icon, placeholder, shortcut badge", () => {
    expect(html).toContain('placeholder="Search templates..."');
    expect(html).toMatch(/<label[^>]*border border-gray-6 bg-gray-1/);
    expect(html).toContain("lucide-search");
    expect(html).toContain("data-search-hint");
    expect(html).toContain("<kbd");
  });

  it("keeps the Filter button a separate, bordered control", () => {
    expect(html).toContain("data-filter-divider");
    expect(html).toMatch(/<button[^>]*border border-gray-6[^>]*>.*Filter/);
  });
});
