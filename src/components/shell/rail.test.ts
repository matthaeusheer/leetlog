import { describe, expect, it } from "vitest";
import { railCollapsed } from "./rail";

describe("railCollapsed", () => {
  it("is collapsed only when the cookie says so", () => {
    expect(railCollapsed("collapsed")).toBe(true);
  });

  it("stays expanded without a cookie or with anything else in it", () => {
    expect(railCollapsed(undefined)).toBe(false);
    expect(railCollapsed("")).toBe(false);
    expect(railCollapsed("expanded")).toBe(false);
    expect(railCollapsed("Collapsed")).toBe(false);
  });
});
