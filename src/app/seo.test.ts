import { afterEach, describe, expect, it, vi } from "vitest";
import { routeRequest } from "@/lib/auth/route-request";
import robots from "./robots";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("sitemap", () => {
  it("lists the public marketing pages as absolute URLs, not login or the app", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://leetlog.dev");
    expect(sitemap().map((e) => e.url)).toEqual([
      "https://leetlog.dev/home",
      "https://leetlog.dev/privacy",
      "https://leetlog.dev/terms",
    ]);
  });
});

describe("siteUrl", () => {
  it("never uses the per-deployment hostname in production", async () => {
    const { siteUrl } = await import("@/lib/seo/site");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_URL", "leetlog-abc.vercel.app");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(siteUrl().origin).toBe("https://leetlog.dev");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(siteUrl().origin).toBe("https://leetlog-abc.vercel.app");
  });
});

describe("robots", () => {
  it("is private by default with an allow list and points at the sitemap", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://leetlog.dev");
    const r = robots();
    expect(r.rules).toEqual({
      userAgent: "*",
      allow: [
        "/$",
        "/home",
        "/privacy",
        "/terms",
        "/login",
        "/_next/static/",
        "/_next/image",
        "/landing/",
      ],
      disallow: "/",
    });
    expect(r.sitemap).toBe("https://leetlog.dev/sitemap.xml");
  });
});

describe("crawlers without a session", () => {
  it.each(["/robots.txt", "/sitemap.xml"])("can fetch %s", (path) => {
    expect(routeRequest({ path, search: "", signedIn: false, emailAllowed: false })).toEqual({
      kind: "continue",
    });
  });
});
