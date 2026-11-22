import { describe, expect, it } from "vitest";
import { config } from "../../proxy";
import { GET as maskableIcon } from "../maskable-icon/route";

// Next compiles the matcher to a regex over the full path.
const matcher = new RegExp(`^${config.matcher[0]}$`);
const skipsProxy = (path: string) => !matcher.test(path);

describe("proxy matcher", () => {
  it.each([
    "/manifest.webmanifest",
    "/opengraph-image",
    "/twitter-image",
    "/apple-icon",
    "/icon/192",
    "/icon/512",
    "/maskable-icon",
  ])("skips the generated brand file %s so crawlers get it signed out", (path) => {
    expect(skipsProxy(path)).toBe(true);
  });

  it.each(["/", "/tracker", "/account", "/home", "/login"])("still runs for %s", (path) => {
    expect(skipsProxy(path)).toBe(false);
  });
});

describe("maskable icon", () => {
  it("is a 512x512 PNG", async () => {
    const res = maskableIcon();
    expect(res.headers.get("content-type")).toBe("image/png");
    const bytes = new DataView(await res.arrayBuffer());
    expect([bytes.getUint32(16), bytes.getUint32(20)]).toEqual([512, 512]);
  });
});
