import { describe, expect, it } from "vitest";
import { checkEnv, checkRemote, checkTestimonials, type Result } from "./preflight";

const good: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  STRIPE_SECRET_KEY: "sk_live_x",
  STRIPE_WEBHOOK_SECRET: "whsec_x",
  STRIPE_PRICE_PRO: "price_pro",
  STRIPE_PRICE_LIFETIME: "price_life",
  NEXT_PUBLIC_SITE_URL: "https://leetlog.io",
};

const failed = (rs: Result[]) => rs.filter((r) => r.level === "fail").map((r) => r.id);
const level = (rs: Result[], id: string) => rs.find((r) => r.id === id)?.level;

describe("checkEnv", () => {
  it("passes a correct production env", () => {
    expect(failed(checkEnv(good, "production"))).toEqual([]);
  });

  it("fails on every missing required variable", () => {
    expect(failed(checkEnv({}, "production"))).toEqual(
      expect.arrayContaining(["env:STRIPE_SECRET_KEY", "env:NEXT_PUBLIC_SITE_URL"]),
    );
  });

  it("fails when the dev login is set, whatever the value", () => {
    expect(failed(checkEnv({ ...good, NEXT_PUBLIC_DEV_LOGIN: "false" }, "production"))).toContain(
      "forbidden:NEXT_PUBLIC_DEV_LOGIN",
    );
  });

  it("fails on public variables that look like secrets", () => {
    expect(failed(checkEnv({ ...good, NEXT_PUBLIC_STRIPE_SECRET: "x" }, "production"))).toContain(
      "public-secret:NEXT_PUBLIC_STRIPE_SECRET",
    );
  });

  it("requires a live Stripe key in production but allows test in staging", () => {
    const test = { ...good, STRIPE_SECRET_KEY: "sk_test_x" };
    expect(failed(checkEnv(test, "production"))).toContain("format:STRIPE_SECRET_KEY");
    expect(failed(checkEnv(test, "staging"))).toEqual([]);
  });

  it("validates the site URL", () => {
    const bad = (url: string, target: "production" | "staging" = "production") =>
      failed(checkEnv({ ...good, NEXT_PUBLIC_SITE_URL: url }, target));
    expect(bad("http://leetlog.io")).toContain("site-url");
    expect(bad("https://leetlog.io/app")).toContain("site-url");
    expect(bad("https://localhost:3000")).toContain("site-url");
    expect(bad("https://leetlog.vercel.app")).toContain("site-url");
    expect(bad("https://leetlog.vercel.app", "staging")).toEqual([]);
    const www = checkEnv({ ...good, NEXT_PUBLIC_SITE_URL: "https://www.leetlog.io" }, "production");
    expect(level(www, "site-url")).toBe("warn");
  });

  it("rejects a local Supabase URL and identical prices", () => {
    const rs = checkEnv(
      {
        ...good,
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
        STRIPE_PRICE_PRO: "price_life",
      },
      "production",
    );
    expect(failed(rs)).toEqual(
      expect.arrayContaining(["format:NEXT_PUBLIC_SUPABASE_URL", "prices-differ"]),
    );
  });

  it("warns when the allowlist is set", () => {
    expect(level(checkEnv({ ...good, ALLOWED_EMAILS: "a@b.c" }, "production"), "allowlist")).toBe(
      "warn",
    );
    expect(level(checkEnv(good, "production"), "allowlist")).toBe("pass");
  });

  it("never prints a value", () => {
    const out = JSON.stringify(
      checkEnv({ ...good, STRIPE_SECRET_KEY: "sk_test_SUPERSECRETVALUE" }, "production"),
    );
    expect(out).not.toContain("SUPERSECRETVALUE");
  });
});

describe("checkTestimonials", () => {
  it("fails while the placeholder marker is present", () => {
    const source = "/** PLACEHOLDERS: every testimonial below is invented. */";
    expect(checkTestimonials(source)[0].level).toBe("fail");
  });

  it("passes without the marker and warns when unreadable", () => {
    expect(checkTestimonials("export const testimonials = []")[0].level).toBe("pass");
    expect(checkTestimonials(null)[0].level).toBe("warn");
  });
});

type Route = { status: number; location?: string };

function fakeFetch(routes: Record<string, Route>) {
  return async (url: string, init?: { method?: string }) => {
    const r = routes[`${init?.method ?? "GET"} ${url}`] ?? { status: 404 };
    return {
      status: r.status,
      headers: { get: (h: string) => (h === "location" ? (r.location ?? null) : null) },
    };
  };
}

describe("checkRemote", () => {
  const site = "https://leetlog.io";
  const ok: Record<string, Route> = {
    [`GET ${site}/home`]: { status: 200 },
    [`GET ${site}/login`]: { status: 200 },
    [`GET ${site}/robots.txt`]: { status: 200 },
    [`GET ${site}/sitemap.xml`]: { status: 200 },
    [`GET ${site}/account`]: { status: 307, location: "/login?next=/account" },
    [`GET ${site}/checkout?plan=pro`]: { status: 307, location: "/login?next=/checkout" },
    [`POST ${site}/api/stripe/webhook`]: { status: 400 },
    [`GET ${site}/demo`]: { status: 404 },
    "GET http://leetlog.io/home": { status: 308, location: `${site}/home` },
    "GET https://www.leetlog.io/home": { status: 308, location: `${site}/home` },
  };

  it("passes a healthy site", async () => {
    const rs = await checkRemote(site, { fetch: fakeFetch(ok), demo: "off" });
    expect(failed(rs)).toEqual([]);
  });

  it("fails when sitemap is missing, webhook open or http does not redirect", async () => {
    const broken = {
      ...ok,
      [`GET ${site}/sitemap.xml`]: { status: 404 },
      [`POST ${site}/api/stripe/webhook`]: { status: 200 },
      "GET http://leetlog.io/home": { status: 200 },
    };
    const rs = await checkRemote(site, { fetch: fakeFetch(broken), demo: "off" });
    expect(failed(rs)).toEqual(
      expect.arrayContaining(["remote:sitemap", "remote:webhook", "remote:https-redirect"]),
    );
  });

  it("checks /demo against the stated intent", async () => {
    const on = await checkRemote(site, { fetch: fakeFetch(ok), demo: "on" });
    expect(failed(on)).toContain("remote:demo");
    const skipped = await checkRemote(site, { fetch: fakeFetch(ok) });
    expect(skipped.find((r) => r.id === "remote:demo")).toBeUndefined();
  });

  it("reports network errors as failures instead of throwing", async () => {
    const rs = await checkRemote(site, {
      fetch: async () => {
        throw new Error("boom");
      },
    });
    expect(failed(rs).length).toBeGreaterThan(0);
  });
});
