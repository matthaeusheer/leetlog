import { afterEach, describe, expect, it, vi } from "vitest";
import { routeRequest } from "@/lib/auth/route-request";
import robots from "./robots";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("sitemap", () => {
  it("lists the public marketing pages as absolute URLs, not login or the app", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://leetlog.io");
    expect(sitemap().map((e) => e.url)).toEqual([
      "https://leetlog.io/home",
      "https://leetlog.io/privacy",
      "https://leetlog.io/terms",
    ]);
  });
});

describe("robots", () => {
  it("is private by default with an allow list and points at the sitemap", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://leetlog.io");
    const r = robots();
    expect(r.rules).toEqual({
      userAgent: "*",
      allow: ["/home", "/login", "/privacy", "/terms"],
      disallow: "/",
    });
    expect(r.sitemap).toBe("https://leetlog.io/sitemap.xml");
  });
});

describe("crawlers without a session", () => {
  it.each(["/robots.txt", "/sitemap.xml"])("can fetch %s", (path) => {
    expect(routeRequest({ path, search: "", signedIn: false, emailAllowed: false })).toEqual({
      kind: "continue",
    });
  });
});
