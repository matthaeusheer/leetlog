import { describe, expect, it } from "vitest";
import { isEmailAllowed, parseAllowlist } from "./allowlist";

describe("allowlist", () => {
  it("parses comma and whitespace separated lists", () => {
    expect(parseAllowlist(" A@x.com, b@y.com\nc@z.com ")).toEqual([
      "a@x.com",
      "b@y.com",
      "c@z.com",
    ]);
    expect(parseAllowlist(undefined)).toEqual([]);
  });

  it("matches case-insensitively", () => {
    expect(isEmailAllowed("A@X.com", ["a@x.com"])).toBe(true);
    expect(isEmailAllowed("other@x.com", ["a@x.com"])).toBe(false);
    expect(isEmailAllowed(undefined, ["a@x.com"])).toBe(false);
  });

  it("allows everyone when the list is empty", () => {
    expect(isEmailAllowed("anyone@x.com", [])).toBe(true);
  });

  it("exempts the exact persona emails, case-insensitively, when the list is restricted", () => {
    expect(isEmailAllowed("peter@leetlog.test", ["a@x.com"])).toBe(true);
    expect(isEmailAllowed("Fiona@LeetLog.test", ["a@x.com"])).toBe(true);
  });

  it("does not exempt other leetlog.test addresses", () => {
    expect(isEmailAllowed("mallory@leetlog.test", ["a@x.com"])).toBe(false);
    expect(isEmailAllowed("peter@leetlog.test.evil.com", ["a@x.com"])).toBe(false);
  });
});
