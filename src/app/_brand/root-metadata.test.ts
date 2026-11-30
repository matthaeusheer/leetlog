import { afterEach, describe, expect, it, vi } from "vitest";
import { rootMetadata, rootViewport } from "./root-metadata";

afterEach(() => vi.unstubAllEnvs());

describe("root metadata for the Installed app", () => {
  it.each([
    ["production", "LeetLog"],
    ["preview", "LeetLog Test"],
  ])("on %s, opens standalone as %s below the status bar", (env, title) => {
    vi.stubEnv("VERCEL_ENV", env);
    const m = rootMetadata();
    expect(m.appleWebApp).toEqual({ capable: true, title, statusBarStyle: "black" });
    expect(m.other).toEqual({ "apple-mobile-web-app-capable": "yes" });
  });

  it("keeps the page title LeetLog on every environment", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(rootMetadata().title).toEqual({ default: "LeetLog", template: "%s · LeetLog" });
  });

  it("colors the browser chrome dark", () => {
    expect(rootViewport.themeColor).toBe("#111111");
  });
});
