import { describe, expect, it } from "vitest";
import { appOrigin, billingView, checkoutDecision, parseCheckoutPlan } from "./policy";

const free = { plan: "free", stripe_customer_id: null };
const lapsed = { plan: "free", stripe_customer_id: "cus_1" };
const pro = { plan: "pro", stripe_customer_id: "cus_1" };
const lifetime = { plan: "lifetime", stripe_customer_id: null };

describe("parseCheckoutPlan", () => {
  it("accepts exactly pro and lifetime", () => {
    expect(parseCheckoutPlan("pro")).toBe("pro");
    expect(parseCheckoutPlan("lifetime")).toBe("lifetime");
  });
  it.each(["", "Pro", "free", "pro ", null, undefined, 3, {}, ["pro"]])("rejects %j", (value) => {
    expect(parseCheckoutPlan(value)).toBeNull();
  });
});

describe("checkoutDecision", () => {
  it("lets Free and Lapsed users buy either Plan", () => {
    for (const profile of [free, lapsed]) {
      expect(checkoutDecision(profile, "pro")).toEqual({ kind: "checkout" });
      expect(checkoutDecision(profile, "lifetime")).toEqual({ kind: "checkout" });
    }
  });
  it("sends a Pro user who wants Pro to the portal, and lets them buy Lifetime", () => {
    expect(checkoutDecision(pro, "pro")).toEqual({ kind: "portal" });
    expect(checkoutDecision(pro, "lifetime")).toEqual({ kind: "checkout" });
  });
  it("never lets a Lifetime user start any checkout", () => {
    expect(checkoutDecision(lifetime, "pro").kind).toBe("reject");
    expect(checkoutDecision(lifetime, "lifetime").kind).toBe("reject");
  });
  it("rejects an unknown stored plan rather than guessing", () => {
    expect(checkoutDecision({ plan: "enterprise", stripe_customer_id: null }, "pro").kind).toBe(
      "reject",
    );
  });
});

describe("billingView", () => {
  it("Free: both upgrades, no portal", () => {
    expect(billingView(free)).toMatchObject({
      label: "Free",
      canBuyPro: true,
      canBuyLifetime: true,
      showPortal: false,
      lifetimeNotice: false,
    });
  });
  it("Lapsed (Free with a customer): both upgrades and the portal", () => {
    expect(billingView(lapsed)).toMatchObject({
      canBuyPro: true,
      canBuyLifetime: true,
      showPortal: true,
    });
  });
  it("Pro: only Lifetime, portal, and the no-refund notice", () => {
    expect(billingView(pro)).toMatchObject({
      label: "Pro",
      canBuyPro: false,
      canBuyLifetime: true,
      showPortal: true,
      lifetimeNotice: true,
    });
  });
  it("Lifetime without a customer: nothing to buy, no portal", () => {
    expect(billingView(lifetime)).toMatchObject({
      label: "Lifetime",
      canBuyPro: false,
      canBuyLifetime: false,
      showPortal: false,
    });
  });
  it("Lifetime with a customer id keeps the portal", () => {
    expect(billingView({ plan: "lifetime", stripe_customer_id: "cus_2" }).showPortal).toBe(true);
  });
});

describe("appOrigin", () => {
  it("prefers the configured site URL and strips any path", () => {
    expect(appOrigin({ siteUrl: "https://leetlog.dev/some/path", host: "evil.test" })).toBe(
      "https://leetlog.dev",
    );
  });
  it("falls back to the Vercel deployment host", () => {
    expect(appOrigin({ vercelUrl: "leetlog-abc.vercel.app", host: "evil.test" })).toBe(
      "https://leetlog-abc.vercel.app",
    );
  });
  it("uses the request host only outside production", () => {
    expect(appOrigin({ host: "100.92.170.15:3010", proto: "http", production: false })).toBe(
      "http://100.92.170.15:3010",
    );
    expect(() => appOrigin({ host: "evil.test", production: true })).toThrow();
  });
  it("rejects a malformed request host", () => {
    expect(() => appOrigin({ host: "a b/c", production: false })).toThrow();
  });
  it("rejects a non-http site URL", () => {
    expect(() => appOrigin({ siteUrl: "javascript:alert(1)" })).toThrow();
  });
});
