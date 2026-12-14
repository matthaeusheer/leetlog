import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "./security-headers";

const base = { supabaseUrl: "https://abc.supabase.co", production: true, enforce: false };

function directive(csp: string, name: string) {
  return csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `));
}

describe("buildCsp", () => {
  it("allows the Supabase origin over http and websocket for connect-src", () => {
    const connect = directive(buildCsp(base), "connect-src");
    expect(connect).toBe(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co https://accounts.google.com/gsi/",
    );
  });

  it("maps a local http Supabase URL to http and ws", () => {
    const connect = directive(
      buildCsp({ ...base, supabaseUrl: "http://127.0.0.1:55321" }),
      "connect-src",
    );
    expect(connect).toBe(
      "connect-src 'self' http://127.0.0.1:55321 ws://127.0.0.1:55321 https://accounts.google.com/gsi/",
    );
  });

  it("falls back to hosted Supabase when the URL is missing or invalid", () => {
    for (const supabaseUrl of [undefined, "", "not a url"]) {
      const connect = directive(buildCsp({ ...base, supabaseUrl }), "connect-src");
      expect(connect).toContain("https://*.supabase.co");
    }
  });

  it("locks down framing, plugins and base uri, and lists the Stripe form targets", () => {
    const csp = buildCsp(base);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(directive(csp, "form-action")).toContain("https://checkout.stripe.com");
    expect(directive(csp, "form-action")).toContain("https://billing.stripe.com");
  });

  it("allows Google Identity Services: its script, button frame, styles and calls", () => {
    const csp = buildCsp(base);
    expect(directive(csp, "script-src")).toContain("https://accounts.google.com/gsi/client");
    expect(directive(csp, "frame-src")).toBe("frame-src https://accounts.google.com/gsi/");
    expect(directive(csp, "style-src")).toContain("https://accounts.google.com/gsi/style");
    expect(directive(csp, "connect-src")).toContain("https://accounts.google.com/gsi/");
  });

  it("allows eval for scripts only outside production", () => {
    expect(directive(buildCsp(base), "script-src")).not.toContain("unsafe-eval");
    expect(directive(buildCsp({ ...base, production: false }), "script-src")).toContain(
      "'unsafe-eval'",
    );
  });
});

describe("securityHeaders", () => {
  const byKey = (opts: Parameters<typeof securityHeaders>[0]) =>
    Object.fromEntries(securityHeaders(opts).map((h) => [h.key, h.value]));

  it("sends the CSP as report-only unless enforcing", () => {
    expect(byKey(base)["Content-Security-Policy-Report-Only"]).toBeTruthy();
    expect(byKey(base)["Content-Security-Policy"]).toBeUndefined();
    const enforced = byKey({ ...base, enforce: true });
    expect(enforced["Content-Security-Policy"]).toBeTruthy();
    expect(enforced["Content-Security-Policy-Report-Only"]).toBeUndefined();
  });

  it("always sends the enforced basics", () => {
    const h = byKey({ ...base, production: false });
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toContain("camera=()");
  });

  it("sends HSTS in production only, without preload", () => {
    expect(byKey(base)["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(byKey({ ...base, production: false })["Strict-Transport-Security"]).toBeUndefined();
  });
});
