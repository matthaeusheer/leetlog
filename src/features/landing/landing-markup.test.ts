import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LAMP_GRID, lampGridCells } from "./lamp-grid";
import { cellsPath, LampStatic } from "./lamp-static";
import { LandingFooter } from "./landing-footer";
import { PLANS } from "./plans";
import { PriceFeedbackForm } from "./price-feedback-form";
import { PlanCard } from "./pricing";

vi.mock("server-only", () => ({}));

describe("lamp without JavaScript", () => {
  const cells = lampGridCells();

  it("draws every lit cell exactly once, in its level", () => {
    for (const level of [1, 2, 3, 4] as const) {
      const step = LAMP_GRID.cell + LAMP_GRID.gap;
      const side = LAMP_GRID.cell - 2 * LAMP_GRID.radius;
      const cell = new RegExp(`M(\\d+) (\\d+)h${side}v${side}h-${side}z`, "g");
      expect(cellsPath(level).replaceAll(cell, "")).toBe("");
      const drawn = [...cellsPath(level).matchAll(cell)].map(
        ([, x, y]) => `${(+x - LAMP_GRID.radius) / step}-${(+y - LAMP_GRID.radius) / step}`,
      );
      const lit = cells.filter((cell) => cell.level === level);
      expect(drawn).toEqual(lit.map((cell) => `${cell.col}-${cell.row}`));
    }
  });

  it("stays a few KB: the markup is sent twice with every landing page", () => {
    expect(renderToStaticMarkup(createElement(LampStatic)).length).toBeLessThan(6000);
  });
});

describe("footer", () => {
  it("ends with the copyright line, below the links", () => {
    const html = renderToStaticMarkup(createElement(LandingFooter));
    expect(html.indexOf("Copyright")).toBeGreaterThan(html.lastIndexOf("</a>"));
    expect(html).not.toContain("sm:flex-row");
  });
});

describe("plan card", () => {
  it.each(["/checkout?plan=pro", "/login?mode=signup"])("links its button to %s", (href) => {
    const html = renderToStaticMarkup(
      createElement(PlanCard, { plan: PLANS[1], action: "cta", href }),
    );
    expect(html).toContain(`href="${href}"`);
  });
});

describe("price feedback", () => {
  it("starts closed: one collapsed trigger button and a hidden form", () => {
    const html = renderToStaticMarkup(createElement(PriceFeedbackForm));
    expect(html).toMatch(
      /<button[^>]*aria-expanded="false"[^>]*>Too pricey\? Tell us what you&#x27;d pay\.<\/button>/,
    );
    expect(html).toMatch(/<form[^>]*hidden=""/);
  });

  it("labels every field a visitor fills in", () => {
    const html = renderToStaticMarkup(createElement(PriceFeedbackForm));
    for (const name of ["price", "note"]) {
      const id = new RegExp(`id="([^"]+)"[^>]*name="${name}"|name="${name}"[^>]*id="([^"]+)"`).exec(
        html,
      );
      const fieldId = id?.[1] ?? id?.[2];
      expect(fieldId, name).toBeDefined();
      expect(html).toContain(`for="${fieldId}"`);
    }
    expect(html).toContain("<legend");
  });
});
