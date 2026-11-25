import { describe, expect, it } from "vitest";
import { isTestEnvironment } from "./environment";

describe("isTestEnvironment", () => {
  it("is true on Vercel preview deployments (Test and PR previews)", () => {
    expect(isTestEnvironment({ VERCEL_ENV: "preview" })).toBe(true);
  });

  it("is false on Production, local dev and anything unexpected", () => {
    for (const VERCEL_ENV of ["production", "development", "", "Preview", " preview", undefined]) {
      expect(isTestEnvironment({ VERCEL_ENV })).toBe(false);
    }
    expect(isTestEnvironment({})).toBe(false);
  });

  it("ignores other variables that only look like Test", () => {
    expect(
      isTestEnvironment({
        VERCEL_ENV: "production",
        VERCEL_TARGET_ENV: "preview",
        NEXT_PUBLIC_SITE_URL: "https://test.leetlog.dev",
      }),
    ).toBe(false);
  });
});
