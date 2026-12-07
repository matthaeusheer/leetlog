import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListRow } from "./list-row";

function render(props: Parameters<typeof ListRow>[0]) {
  return renderToStaticMarkup(createElement(ListRow, props, "Row"));
}

function classes(html: string) {
  return /class="([^"]*)"/.exec(html)?.[1].split(" ") ?? [];
}

describe("ListRow", () => {
  it("is a full-width button with type=button by default", () => {
    const html = render({});
    expect(html).toMatch(/^<button type="button"/);
    expect(classes(html)).toEqual(
      expect.arrayContaining([
        "w-full",
        "text-left",
        "hover:bg-surface",
        "active:bg-element",
        "focus-visible:-outline-offset-2",
        "transition-colors",
        "duration-150",
        "ease-out",
      ]),
    );
  });

  it("keeps an explicit type", () => {
    expect(render({ type: "submit" })).toMatch(/^<button type="submit"/);
  });

  it("size tap: 44px row with 16px inline padding and 14px text", () => {
    expect(classes(render({ size: "tap" }))).toEqual(
      expect.arrayContaining(["flex", "items-center", "gap-2", "min-h-tap", "px-4", "text-14"]),
    );
  });

  it("size auto (default) leaves layout to the caller", () => {
    for (const html of [render({}), render({ size: "auto" })]) {
      const list = classes(html);
      expect(list).not.toContain("flex");
      expect(list).not.toContain("min-h-tap");
      expect(list).not.toContain("px-4");
    }
    expect(classes(render({ className: "flex flex-col p-3" }))).toEqual(
      expect.arrayContaining(["flex", "flex-col", "p-3"]),
    );
  });

  it("tone selected: accent subtle, also on hover", () => {
    const list = classes(render({ tone: "selected" }));
    expect(list).toEqual(expect.arrayContaining(["bg-accent-subtle", "hover:bg-accent-subtle"]));
    expect(list).not.toContain("hover:bg-surface");
  });

  it("tone highlight: the Draft yellow, also on hover", () => {
    const list = classes(render({ tone: "highlight" }));
    expect(list).toEqual(expect.arrayContaining(["bg-highlight", "hover:bg-highlight"]));
    expect(list).not.toContain("hover:bg-surface");
  });

  it("uses role tokens only", () => {
    for (const html of [render({ size: "tap", tone: "selected" }), render({ tone: "highlight" })]) {
      expect(html).not.toMatch(/gray-\d/);
    }
  });

  it("asChild: styles the child, no button and no type", () => {
    const html = renderToStaticMarkup(
      createElement(
        ListRow,
        { asChild: true, size: "tap" },
        createElement("a", { href: "/x" }, "Row"),
      ),
    );
    expect(html).toMatch(/^<a /);
    expect(html).not.toContain("type=");
    expect(html).toContain('href="/x"');
    expect(classes(html)).toEqual(expect.arrayContaining(["w-full", "min-h-tap"]));
  });
});
