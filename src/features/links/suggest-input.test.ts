import { describe, expect, it } from "vitest";
import { MAX_SUGGEST_TEXT, parseSuggestInput } from "./suggest-input";

const ID = "6f1c2a7e-0b7a-4c55-9a51-3d2b8f0e9c11";
const OTHER = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

describe("parseSuggestInput", () => {
  it("accepts a draft Pattern", () => {
    expect(parseSuggestInput({ kind: "pattern", title: "Tree recursion order" })).toEqual({
      kind: "pattern",
      title: "Tree recursion order",
      text: "",
      number: null,
      topicIds: [],
      links: [],
    });
  });

  it("accepts a stored Problem with its links", () => {
    const input = {
      kind: "problem",
      id: ID,
      title: "Two Sum",
      text: "hash map",
      number: 1,
      topicIds: [OTHER],
      links: [{ kind: "template", id: OTHER }],
    };
    expect(parseSuggestInput(input)).toEqual(input);
  });

  it("cuts long text instead of refusing it", () => {
    const parsed = parseSuggestInput({ kind: "template", title: "x", text: "a".repeat(50_000) });
    expect(parsed?.text.length).toBe(MAX_SUGGEST_TEXT);
  });

  it.each([
    ["no object", null],
    ["an unknown kind", { kind: "user", title: "x" }],
    ["a Topic (Topics are not edited in an Editor)", { kind: "topic", title: "x" }],
    ["an id that is no uuid", { kind: "pattern", id: "1 or 1=1", title: "x" }],
    ["a title that is no string", { kind: "pattern", title: 3 }],
    ["a fractional number", { kind: "problem", title: "x", number: 1.5 }],
    ["Topic ids that are no uuids", { kind: "pattern", title: "x", topicIds: ["a"] }],
    ["links that are no refs", { kind: "pattern", title: "x", links: [{ kind: "x", id: ID }] }],
    [
      "too many Topics",
      { kind: "pattern", title: "x", topicIds: Array.from({ length: 21 }, () => ID) },
    ],
  ])("refuses %s", (_label, value) => {
    expect(parseSuggestInput(value)).toBeNull();
  });
});
