import { describe, expect, it } from "vitest";
import { type AllowEntry, checkRawGrays, rawGraysIn, scanRawGrays } from "./raw-gray";

/**
 * Raw grays outside tokens.css (ADR 0028). Components name a role (`text-fg-muted`,
 * `border-line`); only the files below use the scale itself, each for its reason.
 */
const allowlist: AllowEntry[] = [
  {
    path: "src/features/dashboard/heatmap.tsx",
    token: "*",
    reason: "data viz: uses the scale as a scale",
  },
  {
    path: "src/features/dashboard/progress-card.tsx",
    token: "*",
    reason: "data viz: uses the scale as a scale",
  },
  {
    path: "src/features/dashboard/solve-time-chart.tsx",
    token: "*",
    reason: "data viz: uses the scale as a scale",
  },
  {
    path: "src/features/dashboard/topic-coverage.tsx",
    token: "*",
    reason: "data viz: uses the scale as a scale",
  },
  { path: "src/features/investment", token: "*", reason: "data viz: uses the scale as a scale" },
  { path: "src/features/landing", token: "*", reason: "marketing illustration" },
  {
    path: "src/components/ui/kbd.tsx",
    token: "border-gray-11",
    reason: "key cap on an inverse tooltip: no inverse line role",
  },
  {
    path: "src/features/links/editable-links.tsx",
    token: "hover:border-gray-9",
    reason: "dashed add-link box: hover border darker than line-stronger, no role",
  },
];

describe("rawGraysIn", () => {
  const tokens = (text: string) => rawGraysIn(text).map((hit) => hit.token);

  it.each([
    ['"text-gray-11"', "text-gray-11"],
    ["'bg-gray-2 p-2'", "bg-gray-2"],
    ["`flex border-gray-6`", "border-gray-6"],
    ['"border-t-gray-6"', "border-t-gray-6"],
    ['"border-x-gray-4"', "border-x-gray-4"],
    ['"divide-gray-4"', "divide-gray-4"],
    ['"ring-gray-1"', "ring-gray-1"],
    ['"ring-offset-gray-1"', "ring-offset-gray-1"],
    ['"inset-ring-gray-6"', "inset-ring-gray-6"],
    ['"outline-gray-7"', "outline-gray-7"],
    ['"fill-gray-9"', "fill-gray-9"],
    ['"stroke-gray-12"', "stroke-gray-12"],
    ['"decoration-gray-7"', "decoration-gray-7"],
    ['"shadow-gray-6"', "shadow-gray-6"],
    ['"from-gray-1 via-gray-2 to-gray-3"', "from-gray-1"],
    ['"hover:text-gray-12"', "hover:text-gray-12"],
    ['"dark:hover:bg-gray-4"', "dark:hover:bg-gray-4"],
    ['"data-[state=open]:bg-gray-3"', "data-[state=open]:bg-gray-3"],
    ['"[&_svg]:text-gray-9"', "[&_svg]:text-gray-9"],
    ['"placeholder:text-gray-9"', "placeholder:text-gray-9"],
    ['"bg-gray-12/50"', "bg-gray-12/50"],
    ['"!text-gray-11"', "!text-gray-11"],
    ['fill="var(--gray-11)"', "var(--gray-11)"],
    ["color: var( --gray-6 );", "var( --gray-6 )"],
    ["background: var(--color-gray-3);", "--color-gray-3"],
    ['{ caretColor: "var(--gray-3)" }', "var(--gray-3)"],
  ])("finds %s", (text, token) => {
    expect(tokens(text)[0]).toBe(token);
  });

  it("finds every gray in a class list", () => {
    expect(tokens('"from-gray-1 via-gray-2 to-gray-3"')).toEqual([
      "from-gray-1",
      "via-gray-2",
      "to-gray-3",
    ]);
  });

  it.each([
    '"text-fg-muted border-line"',
    '"mytext-gray-12"',
    '"context-gray-12"',
    '"text-gray-12x"',
    '"text-grayish-1"',
    '"gray-12"',
    "var(--gray-alpha)",
    '"bg-gray"',
    "--gray-6: #d9d9d9;",
  ])("ignores %s", (text) => {
    expect(tokens(text)).toEqual([]);
  });

  it("reports the line", () => {
    expect(rawGraysIn('a\nb "x text-gray-9"\n')).toEqual([{ line: 2, token: "text-gray-9" }]);
  });
});

describe("checkRawGrays", () => {
  const hits = [
    { file: "src/a.tsx", line: 1, token: "text-gray-11" },
    { file: "src/charts/b.tsx", line: 4, token: "bg-gray-3" },
    { file: "src/c.tsx", line: 2, token: "border-gray-9" },
  ];

  it("lets allowlisted files, directories and tokens through", () => {
    const result = checkRawGrays(hits, [
      { path: "src/charts", token: "*", reason: "r" },
      { path: "src/c.tsx", token: "border-gray-9", reason: "r" },
    ]);
    expect(result).toEqual({ violations: ["src/a.tsx:1: text-gray-11"], unused: [] });
  });

  it("does not take a directory for a file with the same prefix", () => {
    const result = checkRawGrays(hits, [{ path: "src/c", token: "*", reason: "r" }]);
    expect(result.violations).toContain("src/c.tsx:2: border-gray-9");
  });

  it("reports allowlist entries that match nothing", () => {
    const result = checkRawGrays(hits, [
      { path: "src/c.tsx", token: "border-gray-8", reason: "r" },
    ]);
    expect(result.unused).toEqual(["src/c.tsx: border-gray-8"]);
  });
});

describe("raw grays in src", () => {
  it("only on the allowlist", () => {
    expect(checkRawGrays(scanRawGrays(), allowlist)).toEqual({ violations: [], unused: [] });
  });

  it("every allowlist entry has a reason", () => {
    expect(allowlist.filter((entry) => !entry.reason.trim())).toEqual([]);
  });
});
