import { beforeAll, describe, expect, it } from "vitest";
import { compiler } from "./undefined-utilities";

/** Role utilities (ADR 0028): each alias emits its gray step inline, for its own property only. */

type Compiled = Awaited<ReturnType<typeof compiler>>;
let tailwind: Compiled;

beforeAll(async () => {
  tailwind = await compiler('@import "tailwindcss";\n@import "./src/styles/tokens.css";');
});

/** The declarations of the rule Tailwind generates for one class, or undefined when it generates none. */
function rule(candidate: string): string | undefined {
  const out = tailwind.build([candidate]);
  const selector = `.${candidate.replace(/[^\w-]/g, "\\$&")}`;
  for (const [, head, body] of out.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (head.split(/[\s>:()]+/).includes(selector)) return body.replace(/\s+/g, " ").trim();
  }
  return undefined;
}

const text = { fg: 12, "fg-muted": 11, "fg-subtle": 10, "fg-faint": 9, "fg-inverse": 1 };
const background = {
  canvas: 1,
  surface: 2,
  element: 3,
  "element-hover": 4,
  "element-active": 5,
  line: 6,
  inverse: 12,
  "inverse-hover": 11,
};
const line = {
  "line-faint": 4,
  "line-subtle": 5,
  line: 6,
  "line-strong": 7,
  "line-stronger": 8,
  "line-inverse": 12,
};

type Case = [utility: string, property: string, step: number];
const cases: Case[] = [
  ...Object.entries(text).map(([role, step]): Case => [`text-${role}`, "color", step]),
  ...Object.entries(background).map(
    ([role, step]): Case => [`bg-${role}`, "background-color", step],
  ),
  ...Object.entries(line).flatMap(([role, step]): Case[] => [
    [`border-${role}`, "border-color", step],
    [`border-t-${role}`, "border-top-color", step],
    [`divide-${role}`, "border-color", step],
    [`ring-${role}`, "--tw-ring-color", step],
    [`inset-ring-${role}`, "--tw-inset-ring-color", step],
    [`outline-${role}`, "outline-color", step],
  ]),
];

describe("role utilities", () => {
  it.each(cases)("%s sets %s to gray %i", (utility, property, step) => {
    expect(rule(utility)).toBe(`${property}: var(--gray-${step});`);
  });

  it.each([
    "bg-fg-muted",
    "bg-fg",
    "text-canvas",
    "text-surface",
    "text-line",
    "border-fg",
    "border-surface",
    "ring-fg",
    "outline-canvas",
    "bg-line-strong",
  ])("%s generates nothing", (utility) => {
    expect(rule(utility)).toBeUndefined();
  });

  it("keeps the gray scale", () => {
    expect(rule("text-gray-11")).toBe("color: var(--gray-11);");
    expect(rule("bg-gray-2")).toBe("background-color: var(--gray-2);");
  });
});
