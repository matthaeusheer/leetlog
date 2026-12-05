import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("the Next config", () => {
  it("inlines the CSS, so no stylesheet request blocks the first paint", () => {
    expect(nextConfig.experimental?.inlineCss).toBe(true);
  });
});
