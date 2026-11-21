import { describe, expect, it } from "vitest";
import { loginView } from "@/app/login/login-view";
import { routeRequest } from "@/lib/auth/route-request";
import { safeNext } from "@/lib/auth/safe-next";
import { planCtaHref, visiblePlans } from "./plans";

describe("planCtaHref", () => {
  it("Free is plain sign-up for everyone, no card", () => {
    expect(planCtaHref("Free", { signedIn: false })).toBe("/login?mode=signup");
  });

  it("signed-in Pro and Lifetime go straight to checkout", () => {
    expect(planCtaHref("Pro", { signedIn: true })).toBe("/checkout?plan=pro");
    expect(planCtaHref("Lifetime", { signedIn: true })).toBe("/checkout?plan=lifetime");
  });

  it("signed-out Pro and Lifetime go to sign-up, carrying checkout as next", () => {
    expect(planCtaHref("Pro", { signedIn: false })).toBe(
      "/login?mode=signup&next=%2Fcheckout%3Fplan%3Dpro",
    );
    expect(planCtaHref("Lifetime", { signedIn: false })).toBe(
      "/login?mode=signup&next=%2Fcheckout%3Fplan%3Dlifetime",
    );
  });

  it("the carried next survives every redirect hop unchanged", () => {
    const href = planCtaHref("Pro", { signedIn: false });
    const url = new URL(href, "http://x");
    const next = url.searchParams.get("next");
    expect(safeNext(next)).toBe("/checkout?plan=pro");
    // the Google round trip re-encodes it into the callback URL
    const cb = new URL(`/auth/callback?next=${encodeURIComponent(safeNext(next))}`, "http://x");
    expect(safeNext(cb.searchParams.get("next"))).toBe("/checkout?plan=pro");
    // the sign-up/log-in switch link keeps it
    expect(loginView({ mode: "signup", next: next ?? "" }).switchHref).toContain(
      "next=%2Fcheckout%3Fplan%3Dpro",
    );
    // an already signed-in visitor on /login is forwarded to it
    expect(
      routeRequest({ path: "/login", search: url.search, signedIn: true, emailAllowed: true }),
    ).toEqual({ kind: "redirect", to: "/checkout?plan=pro" });
  });
});

describe("a malicious next never leaves the site", () => {
  it.each([
    "https://evil.com/checkout?plan=pro",
    "//evil.com/checkout?plan=pro",
    "/\\evil.com",
    "/%5Cevil.com",
    "javascript:alert(1)",
  ])("%s", (next) => {
    const to = safeNext(next);
    expect(to.startsWith("/") && !to.startsWith("//") && !to.includes("\\")).toBe(true);
  });
});

describe("visiblePlans", () => {
  const names = (plan: string | null) => visiblePlans(plan).map((p) => p.name);
  it("shows every Plan to visitors, Free and Pro users", () => {
    expect(names(null)).toEqual(["Free", "Pro", "Lifetime"]);
    expect(names("free")).toEqual(["Free", "Pro", "Lifetime"]);
    expect(names("pro")).toEqual(["Free", "Pro", "Lifetime"]);
  });
  it("never shows Pro to a Lifetime user", () => {
    expect(names("lifetime")).toEqual(["Free", "Lifetime"]);
  });
});
