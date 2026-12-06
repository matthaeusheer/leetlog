import { describe, expect, it } from "vitest";
import { ATTEMPT_HREF, isEntityRef, isEntityRefList, MAX_DRAFT_LINKS } from "./links";

const id = "0b6f4f7e-3c1a-4c7e-9a52-6a3c1b2d4e5f";

describe("isEntityRef", () => {
  it("accepts a known kind with a uuid", () => {
    expect(isEntityRef({ kind: "template", id })).toBe(true);
    expect(isEntityRef({ kind: "topic", id: id.toUpperCase() })).toBe(true);
  });

  it.each([
    { kind: "templates", id },
    { kind: "template),or(user_id.neq.x", id },
    { kind: "template", id: `${id},b_id.eq.x` },
    { kind: "template", id: `${id})` },
    { kind: "template", id: "not-a-uuid" },
    { kind: "template" },
    { kind: 1, id },
    null,
    "template:x",
  ])("refuses %j", (value) => {
    expect(isEntityRef(value)).toBe(false);
  });
});

describe("isEntityRefList", () => {
  it("accepts a short list of refs", () => {
    expect(isEntityRefList([{ kind: "problem", id }])).toBe(true);
    expect(isEntityRefList([])).toBe(true);
  });

  it("refuses too many, or anything that is not a ref", () => {
    expect(isEntityRefList(Array(MAX_DRAFT_LINKS + 1).fill({ kind: "problem", id }))).toBe(false);
    expect(isEntityRefList([{ kind: "problem", id: "x" }])).toBe(false);
    expect(isEntityRefList("x")).toBe(false);
  });
});

describe("ATTEMPT_HREF", () => {
  it("opens the Attempt view over its Problem in the Tracker", () => {
    expect(ATTEMPT_HREF("p1", "a1")).toBe("/tracker?problem=p1&attempt=a1");
  });
});
