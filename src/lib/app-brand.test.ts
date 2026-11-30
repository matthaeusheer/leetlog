import { describe, expect, it } from "vitest";
import { appBrand } from "./app-brand";

describe("appBrand", () => {
  it.each([
    ["Production", { VERCEL_ENV: "production" }],
    ["local", {}],
  ])("is LeetLog on the dark tile on %s", (_, env) => {
    expect(appBrand(env)).toEqual({ name: "LeetLog", tile: "#202020" });
  });

  it("is LeetLog Test on the env-ribbon red tile on the Test environment", () => {
    expect(appBrand({ VERCEL_ENV: "preview" })).toEqual({ name: "LeetLog Test", tile: "#c92f33" });
  });
});
