import { describe, expect, it } from "vitest";
import { FROM_EXTENSION, pageMessage, readExtensionMessage, readPageMessage } from "./bridge";

describe("readExtensionMessage", () => {
  it("reads the Extension's messages", () => {
    expect(readExtensionMessage({ source: FROM_EXTENSION, type: "ready" })).toEqual({
      source: FROM_EXTENSION,
      type: "ready",
    });
    const sites = [{ site: "leetcode", state: "reading", read: 40 }];
    expect(readExtensionMessage({ source: FROM_EXTENSION, type: "progress", sites })).toMatchObject(
      { sites },
    );
    expect(
      readExtensionMessage({ source: FROM_EXTENSION, type: "history", sites, history: { x: 1 } }),
    ).toMatchObject({
      history: { x: 1 },
    });
  });

  it("ignores anything else on the window", () => {
    expect(readExtensionMessage(null)).toBeNull();
    expect(readExtensionMessage({ source: "other", type: "ready" })).toBeNull();
    expect(
      readExtensionMessage({
        source: FROM_EXTENSION,
        type: "progress",
        sites: [{ site: "x", state: "done", read: 1 }],
      }),
    ).toBeNull();
    expect(readExtensionMessage({ source: FROM_EXTENSION, type: "nope", sites: [] })).toBeNull();
  });
});

describe("readPageMessage", () => {
  it("round-trips the page's messages and ignores others", () => {
    expect(readPageMessage(pageMessage("start"))).toEqual(pageMessage("start"));
    expect(readPageMessage({ source: FROM_EXTENSION, type: "start" })).toBeNull();
    expect(readPageMessage({ ...pageMessage("ping"), type: "submit" })).toBeNull();
  });
});
