import { describe, expect, it } from "vitest";
import { findGaps } from "./gaps";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";
const T1 = "44444444-4444-4444-8444-444444444444";
const T2 = "55555555-5555-4555-8555-555555555555";
const X1 = "66666666-6666-4666-8666-666666666666";
const X2 = "77777777-7777-4777-8777-777777777777";
const TOPIC = "88888888-8888-4888-8888-888888888888";

describe("findGaps", () => {
  const gaps = findGaps({
    problems: [
      { id: P1, name: "Clone Graph", leetcode_number: 133 },
      { id: P2, name: "Number of Islands", leetcode_number: 200 },
      { id: P3, name: "Not attempted", leetcode_number: null },
    ],
    attempted: new Set([P1, P2]),
    templates: [
      { id: T1, name: "DFS on a graph" },
      { id: T2, name: "Binary search" },
    ],
    patterns: [
      { id: X1, title: "Visited as a map" },
      { id: X2, title: "Lonely" },
    ],
    links: [
      { a_kind: "problem", a_id: P2, b_kind: "template", b_id: T1 },
      { a_kind: "pattern", a_id: X1, b_kind: "topic", b_id: TOPIC },
      { a_kind: "problem", a_id: P1, b_kind: "topic", b_id: TOPIC },
    ],
  });

  it("finds attempted Problems without a Template or Pattern, a Topic does not count", () => {
    expect(gaps.problems_without_template_or_pattern).toEqual([
      { id: P1, name: "Clone Graph", leetcode_number: 133 },
    ]);
  });

  it("finds Templates without a Problem", () => {
    expect(gaps.templates_without_problems).toEqual([{ id: T2, name: "Binary search" }]);
  });

  it("finds Patterns linked to nothing at all", () => {
    expect(gaps.patterns_without_links).toEqual([{ id: X2, title: "Lonely" }]);
  });
});
