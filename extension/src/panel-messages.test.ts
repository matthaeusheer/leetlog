import { describe, expect, it } from "vitest";
import { pageMessage, panelMessage, readPageMessage, readPanelMessage } from "./panel-messages";

describe("readPanelMessage (the in-page panel → the content script)", () => {
  it("reads close, saved and flushed", () => {
    for (const type of ["close", "saved", "flushed"] as const)
      expect(readPanelMessage({ source: "leetlog-panel", type })).toEqual({ type });
  });

  it("reads the content height", () => {
    expect(readPanelMessage({ source: "leetlog-panel", type: "height", height: 512.5 })).toEqual({
      type: "height",
      height: 512.5,
    });
  });

  it("reads what the panel writes", () => {
    expect(readPanelMessage(panelMessage({ type: "height", height: 610 }))).toEqual({
      type: "height",
      height: 610,
    });
  });

  it("drops a height that is not a sane number of pixels", () => {
    for (const height of [-1, Number.NaN, Number.POSITIVE_INFINITY, "300", null, 100_000])
      expect(readPanelMessage({ source: "leetlog-panel", type: "height", height })).toBeNull();
  });

  it("drops other senders and other types", () => {
    expect(readPanelMessage({ source: "leetlog-detector", type: "close" })).toBeNull();
    expect(readPanelMessage({ source: "leetlog-panel", type: "open" })).toBeNull();
    expect(readPanelMessage("close")).toBeNull();
    expect(readPanelMessage(null)).toBeNull();
  });
});

describe("readPageMessage (the content script → the in-page panel)", () => {
  it("reads flush, as the page writes it", () => {
    expect(readPageMessage({ source: "leetlog-page", type: "flush" })).toEqual({ type: "flush" });
    expect(readPageMessage(pageMessage({ type: "flush" }))).toEqual({ type: "flush" });
  });

  it("drops anything else", () => {
    expect(readPageMessage({ source: "leetlog-panel", type: "flush" })).toBeNull();
    expect(readPageMessage({ source: "leetlog-page", type: "close" })).toBeNull();
    expect(readPageMessage([])).toBeNull();
  });
});
