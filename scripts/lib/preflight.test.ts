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
  NEXT_PUBLIC_SITE_URL: "https://leetlog.dev",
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

  it("allows the dev login on test, never on production", () => {
    const dev = { ...good, STRIPE_SECRET_KEY: "sk_test_x", NEXT_PUBLIC_DEV_LOGIN: "true" };
    expect(failed(checkEnv(dev, "test"))).toEqual([]);
    expect(failed(checkEnv({ ...good, NEXT_PUBLIC_DEV_LOGIN: "true" }, "production"))).toContain(
      "forbidden:NEXT_PUBLIC_DEV_LOGIN",
    );
  });

  it("fails on public variables that look like secrets", () => {
    expect(failed(checkEnv({ ...good, NEXT_PUBLIC_STRIPE_SECRET: "x" }, "production"))).toContain(
      "public-secret:NEXT_PUBLIC_STRIPE_SECRET",
    );
  });

  it("requires a live Stripe key in production but allows test on the Test environment", () => {
    const test = { ...good, STRIPE_SECRET_KEY: "sk_test_x" };
    expect(failed(checkEnv(test, "production"))).toContain("format:STRIPE_SECRET_KEY");
    expect(failed(checkEnv(test, "test"))).toEqual([]);
  });

  it("validates the site URL", () => {
    const bad = (url: string, target: "production" | "test" = "production") =>
      failed(checkEnv({ ...good, NEXT_PUBLIC_SITE_URL: url }, target));
    expect(bad("http://leetlog.dev")).toContain("site-url");
    expect(bad("https://leetlog.dev/app")).toContain("site-url");
    expect(bad("https://localhost:3000")).toContain("site-url");
    expect(bad("https://leetlog.vercel.app")).toContain("site-url");
    expect(bad("https://leetlog.vercel.app", "test")).toEqual([]);
    const www = checkEnv(
      { ...good, NEXT_PUBLIC_SITE_URL: "https://www.leetlog.dev" },
      "production",
    );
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

  it("warns on production without the Google client id (Google's dialog then names Supabase)", () => {
    const id = "google-client-id";
    expect(level(checkEnv(good, "production"), id)).toBe("warn");
    expect(level(checkEnv(good, "test"), id)).toBe("pass");
    const withId = (value: string) => ({ ...good, NEXT_PUBLIC_GOOGLE_CLIENT_ID: value });
    expect(level(checkEnv(withId("123-abc.apps.googleusercontent.com"), "production"), id)).toBe(
      "pass",
    );
    expect(level(checkEnv(withId("GOCSPX-secret"), "production"), id)).toBe("fail");
  });

  it("fails when ADMIN_EMAILS is set without PERSONA_PASSWORD", () => {
    expect(failed(checkEnv({ ...good, ADMIN_EMAILS: "a@b.c" }, "production"))).toContain(
      "persona-switcher",
    );
    expect(
      failed(checkEnv({ ...good, ADMIN_EMAILS: "a@b.c", PERSONA_PASSWORD: "x" }, "production")),
    ).toEqual([]);
    expect(failed(checkEnv({ ...good, PERSONA_PASSWORD: "x" }, "production"))).toEqual([]);
  });

  it("fails when PERSONA_PASSWORD or ADMIN_EMAILS is NEXT_PUBLIC_", () => {
    expect(
      failed(checkEnv({ ...good, NEXT_PUBLIC_PERSONA_PASSWORD: "x" }, "production")),
    ).toContain("public-persona:NEXT_PUBLIC_PERSONA_PASSWORD");
    expect(
      failed(checkEnv({ ...good, NEXT_PUBLIC_ADMIN_EMAILS: "a@b.c" }, "production")),
    ).toContain("public-persona:NEXT_PUBLIC_ADMIN_EMAILS");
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

type Route = { status: number; location?: string; body?: string };

function fakeFetch(routes: Record<string, Route>) {
  return async (url: string, init?: { method?: string }) => {
    const r = routes[`${init?.method ?? "GET"} ${url}`] ?? { status: 404 };
    return {
      status: r.status,
      headers: { get: (h: string) => (h === "location" ? (r.location ?? null) : null) },
      text: async () => r.body ?? "",
    };
  };
}

describe("checkRemote", () => {
  const site = "https://leetlog.dev";
  const ok: Record<string, Route> = {
    [`GET ${site}/home`]: { status: 200 },
    [`GET ${site}/login`]: { status: 200 },
    [`GET ${site}/robots.txt`]: { status: 200 },
    [`GET ${site}/sitemap.xml`]: { status: 200 },
    [`GET ${site}/account`]: { status: 307, location: "/login?next=/account" },
    [`GET ${site}/checkout?plan=pro`]: { status: 307, location: "/login?next=/checkout" },
    [`POST ${site}/api/stripe/webhook`]: { status: 400 },
    [`GET ${site}/demo`]: { status: 404 },
    "GET http://leetlog.dev/home": { status: 308, location: `${site}/home` },
    "GET https://www.leetlog.dev/home": { status: 308, location: `${site}/home` },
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
      "GET http://leetlog.dev/home": { status: 200 },
    };
    const rs = await checkRemote(site, { fetch: fakeFetch(broken), demo: "off" });
    expect(failed(rs)).toEqual(
      expect.arrayContaining(["remote:sitemap", "remote:webhook", "remote:https-redirect"]),
    );
  });

  it("checks /demo against the stated intent", async () => {
    const on = await checkRemote(site, { fetch: fakeFetch(ok), demo: "on" });
    expect(failed(on)).toContain("remote:demo");
    // A live demo sets its cookie and redirects into the app (src/app/demo/route.ts).
    for (const location of ["/", `${site}/`]) {
      const live = { ...ok, [`GET ${site}/demo`]: { status: 303, location } };
      expect(failed(await checkRemote(site, { fetch: fakeFetch(live), demo: "on" }))).toEqual([]);
      expect(failed(await checkRemote(site, { fetch: fakeFetch(live), demo: "off" }))).toContain(
        "remote:demo",
      );
    }
    // A redirect elsewhere (e.g. to the Vercel login) is not a live demo.
    const elsewhere = {
      ...ok,
      [`GET ${site}/demo`]: { status: 302, location: "https://vercel.com/sso-api" },
    };
    expect(failed(await checkRemote(site, { fetch: fakeFetch(elsewhere), demo: "on" }))).toContain(
      "remote:demo",
    );
    const skipped = await checkRemote(site, { fetch: fakeFetch(ok) });
    expect(skipped.find((r) => r.id === "remote:demo")).toBeUndefined();
  });

  it("sends the Vercel bypass secret to the site itself, never to another host", async () => {
    const seen: { url: string; bypass?: string }[] = [];
    const spy = async (url: string, init?: { headers?: Record<string, string> }) => {
      seen.push({ url, bypass: init?.headers?.["x-vercel-protection-bypass"] });
      return { status: 200, headers: { get: () => null } };
    };
    await checkRemote(site, { fetch: spy, bypassSecret: "s3cret" });
    const own = seen.filter((c) => new URL(c.url).hostname === "leetlog.dev");
    const other = seen.filter((c) => new URL(c.url).hostname !== "leetlog.dev");
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((c) => c.bypass === "s3cret")).toBe(true);
    expect(other.length).toBeGreaterThan(0);
    expect(other.every((c) => !c.bypass)).toBe(true);
  });

  it("checks the Test ribbon on /login against the target", async () => {
    const ribbon = {
      ...ok,
      [`GET ${site}/login`]: {
        status: 200,
        body: '<div data-env-ribbon="" class="env-ribbon">Test</div>',
      },
    };
    const plain = { ...ok, [`GET ${site}/login`]: { status: 200, body: "<main>Log in</main>" } };
    expect(failed(await checkRemote(site, { fetch: fakeFetch(ribbon), envRibbon: "on" }))).toEqual(
      [],
    );
    expect(failed(await checkRemote(site, { fetch: fakeFetch(plain), envRibbon: "off" }))).toEqual(
      [],
    );
    expect(
      failed(await checkRemote(site, { fetch: fakeFetch(ribbon), envRibbon: "off" })),
    ).toContain("remote:env-ribbon");
    expect(failed(await checkRemote(site, { fetch: fakeFetch(plain), envRibbon: "on" }))).toContain(
      "remote:env-ribbon",
    );
    const down = { ...ok, [`GET ${site}/login`]: { status: 500 } };
    expect(failed(await checkRemote(site, { fetch: fakeFetch(down), envRibbon: "off" }))).toContain(
      "remote:env-ribbon",
    );
    const skipped = await checkRemote(site, { fetch: fakeFetch(ribbon) });
    expect(skipped.find((r) => r.id === "remote:env-ribbon")).toBeUndefined();
  });

  it("skips the www redirect check when asked (the Test host has no www)", async () => {
    const rs = await checkRemote(site, { fetch: fakeFetch(ok), wwwRedirect: false });
    expect(rs.find((r) => r.id === "remote:host-redirect")).toBeUndefined();
  });

  it("never prints the bypass secret", async () => {
    const rs = await checkRemote(site, { fetch: fakeFetch(ok), bypassSecret: "s3cret" });
    expect(JSON.stringify(rs)).not.toContain("s3cret");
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
