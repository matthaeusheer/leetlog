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
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/%09/evil.com",
    "/%0a/evil.com",
    "/%0d/evil.com",
    "/%5c/evil.com",
    "/%5C%5Cevil.com",
    "/%2f/evil.com",
    "/%2F%2Fevil.com",
    "/\u0000/evil.com",
    "javascript:alert(1)",
    "/%E0%A4%A",
  ])("rejects %j", (next) => {
    expect(safeNext(next)).toBe("/");
  });

  it("never leaves the site, whatever a browser makes of it", () => {
    for (const next of ["/\t/evil.com", "/%09/evil.com", "/a/../\\evil.com"]) {
      expect(new URL(safeNext(next), "https://leetlog.dev").origin).toBe("https://leetlog.dev");
    }
  });

  it("keeps encoded characters that are harmless", () => {
    expect(safeNext("/tracker?topic=a%20b")).toBe("/tracker?topic=a%20b");
  });

  it("falls back to the dashboard when missing", () => {
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});
