import { describe, expect, it } from "vitest";
import { appBrand } from "./app-brand";

describe("appBrand", () => {
  it.each([{ VERCEL_ENV: "production" }, {}])("is LeetLog on the dark tile for %o", (env) => {
    expect(appBrand(env)).toEqual({ name: "LeetLog", tile: "#202020" });
  });

  it("is LeetLog Test on the env-ribbon red tile on the Test environment", () => {
    expect(appBrand({ VERCEL_ENV: "preview" })).toEqual({ name: "LeetLog Test", tile: "#c92f33" });
  });
});
