import { afterEach, describe, expect, it, vi } from "vitest";
import { buildOrigin, leetlogOrigin, manifest } from "./manifest";

describe("the Extension's manifest", () => {
  it("asks for storage and the three sites only, LeetLog's origin from the build", () => {
    const built = manifest({ leetlogUrl: "http://localhost:3312/", version: "0.1.0" });
    expect(built).toMatchObject({
      manifest_version: 3,
      name: "leetlog.dev (localhost:3312)",
      version: "0.1.0",
      permissions: ["storage", "scripting"],
      host_permissions: [
        "http://localhost:3312/*",
        "https://leetcode.com/*",
        "https://neetcode.io/*",
      ],
      action: { default_popup: "panel.html?mode=popup" },
      background: { service_worker: "background.js", type: "module" },
    });
  });

  it("asks for no permission beyond storage, scripting into its own hosts, and its hosts", () => {
    const built = manifest({ leetlogUrl: "https://leetlog.dev", version: "0.1.0" });
    // scripting reaches only the host permissions below (no warning of its own): it starts the
    // Import bridge in LeetLog tabs open at install, instead of reloading them.
    expect(built.permissions).toEqual(["storage", "scripting"]);
    expect(JSON.stringify(built)).not.toMatch(/<all_urls>|"tabs"|"cookies"/);
  });

  it("watches submissions on LeetCode and NeetCode, answers the Import page on LeetLog", () => {
    const built = manifest({ leetlogUrl: "https://leetlog.dev", version: "0.1.0" });
    const sites = ["https://leetcode.com/*", "https://neetcode.io/*"];
    expect(built.content_scripts).toEqual([
      { matches: sites, js: ["detector.js"], run_at: "document_start", world: "MAIN" },
      { matches: sites, js: ["content.js"], run_at: "document_idle" },
      { matches: ["https://leetlog.dev/*"], js: ["import-bridge.js"], run_at: "document_idle" },
    ]);
  });

  it("answers the Import page on the build's LeetLog origin only", () => {
    const built = manifest({ leetlogUrl: "http://localhost:3312/import", version: "0.1.0" });
    expect(built.content_scripts.at(-1)).toEqual({
      matches: ["http://localhost:3312/*"],
      js: ["import-bridge.js"],
      run_at: "document_idle",
    });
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

  it("is named leetlog.dev for Production, after its site for any other", () => {
    const name = (leetlogUrl: string) => manifest({ leetlogUrl, version: "0.1.0" }).name;
    expect(name("https://leetlog.dev")).toBe("leetlog.dev");
    expect(name("https://leetlog.dev/import")).toBe("leetlog.dev");
    expect(name("https://test.leetlog.dev")).toBe("leetlog.dev (test.leetlog.dev)");
    expect(name("http://localhost:3000/")).toBe("leetlog.dev (localhost:3000)");
    expect(name("http://leetlog.dev")).toBe("leetlog.dev (leetlog.dev)");
  });

  it("takes LeetLog's origin from LEETLOG_URL, Production by default", () => {
    expect(leetlogOrigin(undefined)).toBe("https://leetlog.dev");
    expect(leetlogOrigin("https://test.leetlog.dev/some/path")).toBe("https://test.leetlog.dev");
    expect(() => leetlogOrigin("leetlog.dev")).toThrow();
    expect(() => leetlogOrigin("ftp://leetlog.dev")).toThrow();
  });
});

describe("buildOrigin: the LeetLog a build talks to", () => {
  afterEach(() => vi.unstubAllEnvs());
  const env = (values: Record<string, string>) => {
    for (const key of ["LEETLOG_URL", "NEXT_PUBLIC_SITE_URL", "VERCEL_URL", "VERCEL_ENV"])
      vi.stubEnv(key, values[key] ?? "");
  };

  it("is Production when nothing says otherwise", () => {
    env({});
    expect(buildOrigin()).toBe("https://leetlog.dev");
  });

  it("is LEETLOG_URL when given", () => {
    env({
      LEETLOG_URL: "http://localhost:3330/",
      NEXT_PUBLIC_SITE_URL: "https://test.leetlog.dev",
    });
    expect(buildOrigin()).toBe("http://localhost:3330");
  });

  it("is this deployment's own origin in a Next build (NEXT_PUBLIC_SITE_URL)", () => {
    env({ NEXT_PUBLIC_SITE_URL: "https://test.leetlog.dev" });
    expect(buildOrigin()).toBe("https://test.leetlog.dev");
  });

  it("is a preview's host, never a Production deployment's own host", () => {
    env({ VERCEL_URL: "leetlog-abc.vercel.app", VERCEL_ENV: "preview" });
    expect(buildOrigin()).toBe("https://leetlog-abc.vercel.app");
    env({ VERCEL_URL: "leetlog-abc.vercel.app", VERCEL_ENV: "production" });
    expect(buildOrigin()).toBe("https://leetlog.dev");
  });
});
