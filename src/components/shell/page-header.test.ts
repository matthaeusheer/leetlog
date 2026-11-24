import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// The views render as in the browser; only the server side and the router are stubbed.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ requireWritableUser: vi.fn(), requireUser: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

const { CardListSkeleton, GraphSkeleton, TrackerSkeleton } = await import("./skeletons");
const { TrackerView } = await import("@/features/tracker/tracker-view");
const { TemplatesList } = await import("@/features/templates/templates-list");
const { PatternsList } = await import("@/features/patterns/patterns-list");
const { GraphView } = await import("@/features/graph/graph-view");

const topic = { id: "t1", name: "Trees", hue: 150, position: 1, created_at: "2026-01-01" };
const template = {
  id: "a",
  name: "BFS",
  slug: "bfs",
  topic_id: "t1",
  signals: null,
  data_structures: null,
  time_complexity: null,
  space_complexity: null,
  variations: null,
  pitfalls: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
  examples: [],
  links: [],
};
const pattern = {
  id: "p",
  pattern: {
    id: "p",
    title: "Rule",
    section: null,
    rule: "r",
    why: null,
    example: null,
    trap: null,
    created_at: "2026-01-01",
    updated_at: "2026-01-01",
  },
  links: [],
};

const pages: [string, () => ReactElement][] = [
  [
    "Tracker",
    () =>
      createElement(TrackerView, {
        plan: "pro",
        topics: [topic],
        problems: [],
        attempts: [],
      } as never),
  ],
  [
    "Templates",
    () =>
      createElement(TemplatesList, {
        templates: [template],
        topics: [topic],
        initialTopic: null,
      } as never),
  ],
  [
    "Patterns",
    () =>
      createElement(PatternsList, {
        patterns: [pattern],
        topics: [topic],
        initialTopic: null,
      } as never),
  ],
  [
    "Graph",
    () =>
      createElement(GraphView, {
        graph: {
          nodes: [
            {
              key: "topic:t1",
              kind: "topic",
              id: "t1",
              title: "Trees",
              href: "/",
              hue: 150,
              time: 0,
              topics: ["t1"],
            },
          ],
          edges: [],
        },
      } as never),
  ],
  ["Tracker loading", () => createElement(TrackerSkeleton)],
  ["Templates loading", () => createElement(CardListSkeleton, { title: "Templates" })],
  ["Graph loading", () => createElement(GraphSkeleton)],
];

/**
 * Everything that decides where the title and the search field are: the header's own markup up
 * to the title, and the Filter bar up to the search input. Words (title, placeholder, actions)
 * differ by page and are left out.
 */
function layout(html: string) {
  const header = /<header[^>]*><div[^>]*><div[^>]*><div[^>]*>.*?<h1[^>]*>/.exec(html)?.[0];
  const filter = /<div data-filter-bar[^>]*>.*?<input/.exec(html)?.[0];
  return { header, filter };
}

describe("page header", () => {
  const expected = layout(renderToStaticMarkup(pages[0][1]()));

  it("is found on the Tracker", () => {
    expect(expected.header).toContain("h-16");
    expect(expected.header).not.toContain("flex-wrap");
    expect(expected.filter).toContain("<label");
  });

  it("starts the title row with the phone menu button", () => {
    expect(expected.header).toMatch(/<button[^>]*data-nav-menu-button[^>]*sm:hidden[^>]*>.*<h1/);
  });

  it.each(pages.slice(1))("has the Tracker's layout on %s", (_name, render) => {
    expect(layout(renderToStaticMarkup(render()))).toEqual(expected);
  });
});
