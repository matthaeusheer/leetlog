import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TextButton } from "./text-button";

const render = (props: Record<string, unknown> = {}, child: unknown = "Show more") =>
  renderToStaticMarkup(createElement(TextButton, props as never, child as never));

describe("TextButton", () => {
  it("is a button that submits nothing", () => {
    expect(render()).toMatch(/^<button type="button"[^>]*>Show more<\/button>$/);
  });

  it("keeps a type it is given", () => {
    expect(render({ type: "submit" })).toContain('type="submit"');
  });

  it("is muted text that turns full with an underline on hover", () => {
    const html = render();
    for (const name of ["text-fg-muted", "hover:text-fg", "hover:underline", "rounded-chip"]) {
      expect(html).toContain(name);
    }
  });

  it("uses the accent text color with tone accent", () => {
    const html = render({ tone: "accent" });
    expect(html).toContain("text-accent-text");
    expect(html).toContain("hover:underline");
    expect(html).not.toContain("text-fg-muted");
    expect(html).not.toContain("hover:text-fg");
  });

  it("lets the caller's classes win", () => {
    const html = render({ className: "text-13 hover:no-underline" });
    expect(html).toContain("text-13");
    expect(html).toContain("hover:no-underline");
    expect(html).not.toContain("hover:underline");
  });

  it("styles its child with asChild, adding no type", () => {
    const html = render({ asChild: true }, createElement("a", { href: "/x" }, "All"));
    expect(html).toMatch(/^<a [^>]*>All<\/a>$/);
    expect(html).toContain('href="/x"');
    expect(html).toContain("text-fg-muted");
    expect(html).not.toContain("type=");
  });
});
