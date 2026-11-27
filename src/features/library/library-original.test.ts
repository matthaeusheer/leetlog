import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { isUntouched, LibraryOriginal } from "./library-original";

describe("isUntouched", () => {
  it("is a Library copy nobody has changed", () => {
    expect(isUntouched({ library_item_id: "lib", touched_at: null })).toBe(true);
  });

  it("stops at the first change", () => {
    expect(isUntouched({ library_item_id: "lib", touched_at: "2026-11-27T10:00:00Z" })).toBe(false);
  });

  it("is never an item of one's own", () => {
    expect(isUntouched({ library_item_id: null, touched_at: null })).toBe(false);
    expect(isUntouched({})).toBe(false);
  });
});

describe("LibraryOriginal", () => {
  it("says it in two words", () => {
    const html = renderToStaticMarkup(createElement(LibraryOriginal));
    expect(html).toContain("Library original");
    expect(html).not.toMatch(/untouched|Make it yours/i);
  });
});
