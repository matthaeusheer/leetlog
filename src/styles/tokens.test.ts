import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** WCAG AA for normal text: the muted/semantic text tokens must stay readable on the surfaces they sit on. */
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

type Vars = Record<string, string>;
type Rgb = [number, number, number];

function block(selectorStart: string): Vars {
  const start = css.indexOf(selectorStart);
  const body = css.slice(start, css.indexOf("\n}", start));
  const vars: Vars = {};
  for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[name] = value.trim();
  return vars;
}

function rgb(value: string, vars: Vars): Rgb {
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  if (ref) return rgb(vars[ref[1]], vars);
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255) as Rgb;
  }
  const ok = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/);
  if (!ok) throw new Error(`unsupported colour ${value}`);
  const [l, c, h] = [Number(ok[1]), Number(ok[2]), (Number(ok[3]) * Math.PI) / 180];
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((x) => {
    const v = Math.min(1, Math.max(0, x));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  }) as Rgb;
}

function luminance([r, g, b]: Rgb) {
  const f = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(fg: string, bg: string, vars: Vars) {
  const [hi, lo] = [luminance(rgb(fg, vars)), luminance(rgb(bg, vars))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(":root {");
// The dark block is also the marketing surface's block; it inherits nothing from :root here, so merge.
const dark = { ...light, ...block(".dark,\n:root:has") };
const surfaces = ["gray-1", "gray-2", "gray-3"];
const texts = ["gray-10", "gray-11", "gray-12", "accent-text", "danger", "warning"];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s text tokens reach 4.5:1", (_name, vars) => {
  for (const text of texts) {
    for (const surface of surfaces) {
      it(`${text} on ${surface}`, () => {
        expect(contrast(`var(--${text})`, `var(--${surface})`, vars)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  for (const text of texts) {
    it(`${text} on highlight`, () => {
      expect(contrast(`var(--${text})`, "var(--highlight)", vars)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("env-ribbon-text on env-ribbon", () => {
    expect(contrast("var(--env-ribbon-text)", "var(--env-ribbon)", vars)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
  it("danger on danger-subtle", () => {
    expect(contrast("var(--danger)", "var(--danger-subtle)", vars)).toBeGreaterThanOrEqual(4.5);
  });
});

/** Role variables (ADR 0028) and the gray step each aliases; the table in docs/design.md. */
const roles: Record<string, number> = {
  fg: 12,
  "fg-muted": 11,
  "fg-subtle": 10,
  "fg-faint": 9,
  "fg-inverse": 1,
  "bg-canvas": 1,
  "bg-surface": 2,
  "bg-element": 3,
  "bg-element-hover": 4,
  "bg-element-active": 5,
  "bg-line": 6,
  "bg-inverse": 12,
  "bg-inverse-hover": 11,
  "line-faint": 4,
  "line-subtle": 5,
  line: 6,
  "line-strong": 7,
  "line-stronger": 8,
  "line-inverse": 12,
};

describe.each([
  // Unmerged: a `class="dark"` subtree only gets what the dark block itself declares.
  ["light", block(":root {")],
  ["dark", block(".dark,\n:root:has")],
])("%s role variables", (_name, vars) => {
  it.each(Object.entries(roles))("--%s is gray %i", (role, step) => {
    expect(vars[role]).toBe(`var(--gray-${step})`);
    expect(vars[`gray-${step}`]).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe.each([
  ["light", light],
  ["dark", dark],
])("%s text roles reach 4.5:1", (_name, vars) => {
  for (const text of ["fg", "fg-muted", "fg-subtle"]) {
    for (const surface of ["bg-canvas", "bg-surface"]) {
      it(`${text} on ${surface}`, () => {
        expect(contrast(`var(--${text})`, `var(--${surface})`, vars)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
