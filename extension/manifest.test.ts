import { describe, expect, it } from "vitest";
import { leetlogOrigin, manifest } from "./manifest";

describe("the Extension's manifest", () => {
  it("asks for storage and the three sites only, LeetLog's origin from the build", () => {
    const built = manifest({ leetlogUrl: "http://localhost:3312/", version: "0.1.0" });
    expect(built).toMatchObject({
      manifest_version: 3,
      name: "leetlog.dev",
      version: "0.1.0",
      permissions: ["storage"],
      host_permissions: [
        "http://localhost:3312/*",
        "https://leetcode.com/*",
        "https://neetcode.io/*",
      ],
      action: { default_popup: "panel.html?mode=popup" },
      background: { service_worker: "background.js", type: "module" },
    });
  });

  it("takes LeetLog's origin from LEETLOG_URL, Production by default", () => {
    expect(leetlogOrigin(undefined)).toBe("https://leetlog.dev");
    expect(leetlogOrigin("https://test.leetlog.dev/some/path")).toBe("https://test.leetlog.dev");
    expect(() => leetlogOrigin("leetlog.dev")).toThrow();
    expect(() => leetlogOrigin("ftp://leetlog.dev")).toThrow();
  });
});
