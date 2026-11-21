import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-origin paths, with their query", () => {
    expect(safeNext("/problems")).toBe("/problems");
    expect(safeNext("/tracker?topic=graphs")).toBe("/tracker?topic=graphs");
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "/foo\\bar",
    "https://evil.com",
    "evil.com",
    "",
  ])("rejects %s", (next) => {
    expect(safeNext(next)).toBe("/");
  });

  it("falls back to the dashboard when missing", () => {
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});
