import { describe, expect, it } from "vitest";
import { rootMetadata, rootViewport } from "./root-metadata";

describe("root metadata for the Installed app", () => {
  it.each([
    ["Production", { VERCEL_ENV: "production" }, "LeetLog"],
    ["the Test environment", { VERCEL_ENV: "preview" }, "LeetLog Test"],
  ])("on %s, opens standalone as %s under a see-through status bar", (_, env, title) => {
    const m = rootMetadata(env);
    expect(m.appleWebApp).toEqual({ capable: true, title, statusBarStyle: "black-translucent" });
    expect(m.other).toEqual({ "apple-mobile-web-app-capable": "yes" });
  });

  it("keeps the page title LeetLog on the Test environment", () => {
    expect(rootMetadata({ VERCEL_ENV: "preview" }).title).toEqual({
      default: "LeetLog",
      template: "%s · LeetLog",
    });
  });

  it("lets the page draw under the status bar, so the safe-area insets are real", () => {
    expect(rootViewport.viewportFit).toBe("cover");
  });

  it("colors the browser chrome dark", () => {
    expect(rootViewport.themeColor).toBe("#111111");
  });
});
