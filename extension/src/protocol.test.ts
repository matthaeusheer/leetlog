import { describe, expect, it } from "vitest";
import { readTabMessage } from "./protocol";

const OWN = "abcdefghijklmnopabcdefghijklmnop";

describe("readTabMessage (the toolbar popup opening on a problem page's tab)", () => {
  it("reads the popup's question from this Extension", () => {
    expect(readTabMessage({ type: "problem" }, { id: OWN }, OWN)).toEqual({ type: "problem" });
  });

  it("ignores another extension, or no sender id", () => {
    expect(readTabMessage({ type: "problem" }, { id: "other" }, OWN)).toBeNull();
    expect(readTabMessage({ type: "problem" }, {}, OWN)).toBeNull();
  });

  it("ignores other messages", () => {
    expect(readTabMessage({ type: "saved" }, { id: OWN }, OWN)).toBeNull();
    expect(readTabMessage("problem", { id: OWN }, OWN)).toBeNull();
  });
});
