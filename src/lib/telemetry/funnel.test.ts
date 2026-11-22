import { describe, expect, it } from "vitest";
import { isNewAccount, upgradedPlan } from "./funnel";

const now = new Date("2026-11-22T12:00:00Z");

describe("isNewAccount", () => {
  it("is true for an account created seconds ago", () => {
    expect(isNewAccount("2026-11-22T11:59:30Z", now)).toBe(true);
  });
  it("is false for an older account", () => {
    expect(isNewAccount("2026-11-20T11:59:30Z", now)).toBe(false);
  });
  it("is false when the date is missing or invalid", () => {
    expect(isNewAccount(undefined, now)).toBe(false);
    expect(isNewAccount("not a date", now)).toBe(false);
  });
});

describe("upgradedPlan", () => {
  it("reports a move from free to pro or lifetime", () => {
    expect(upgradedPlan("free", { plan: "pro" })).toBe("pro");
    expect(upgradedPlan("free", { plan: "lifetime" })).toBe("lifetime");
  });
  it("reports pro to lifetime", () => {
    expect(upgradedPlan("pro", { plan: "lifetime" })).toBe("lifetime");
  });
  it("ignores unchanged plans (renewals, retries) and updates without a plan", () => {
    expect(upgradedPlan("pro", { plan: "pro" })).toBeNull();
    expect(upgradedPlan("pro", { current_period_end: "x" })).toBeNull();
  });
  it("ignores downgrades", () => {
    expect(upgradedPlan("pro", { plan: "free" })).toBeNull();
    expect(upgradedPlan("lifetime", { plan: "pro" })).toBeNull();
  });
});
