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

  it("asks for no permission beyond storage and its hosts", () => {
    const built = manifest({ leetlogUrl: "https://leetlog.dev", version: "0.1.0" });
    expect(built.permissions).toEqual(["storage"]);
    expect(JSON.stringify(built)).not.toMatch(/<all_urls>|"tabs"|"scripting"|"cookies"/);
  });

  it("watches submissions on LeetCode and NeetCode problem pages only", () => {
    const built = manifest({ leetlogUrl: "https://leetlog.dev", version: "0.1.0" });
    const problemPages = ["https://leetcode.com/problems/*", "https://neetcode.io/problems/*"];
    expect(built.content_scripts).toEqual([
      { matches: problemPages, js: ["detector.js"], run_at: "document_start", world: "MAIN" },
      { matches: problemPages, js: ["content.js"], run_at: "document_idle" },
    ]);
  });

  it("lets only LeetCode and NeetCode pages frame the Log panel", () => {
    const built = manifest({ leetlogUrl: "https://leetlog.dev", version: "0.1.0" });
    expect(built.web_accessible_resources).toEqual([
      {
        resources: ["panel.html", "panel.js", "panel.css", "fonts/*"],
        matches: ["https://leetcode.com/*", "https://neetcode.io/*"],
      },
    ]);
  });

  it("takes LeetLog's origin from LEETLOG_URL, Production by default", () => {
    expect(leetlogOrigin(undefined)).toBe("https://leetlog.dev");
    expect(leetlogOrigin("https://test.leetlog.dev/some/path")).toBe("https://test.leetlog.dev");
    expect(() => leetlogOrigin("leetlog.dev")).toThrow();
    expect(() => leetlogOrigin("ftp://leetlog.dev")).toThrow();
  });
});
