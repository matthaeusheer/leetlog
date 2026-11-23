import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isStripeTestMode } from "./mode";

describe("isStripeTestMode", () => {
  it("is true for test-mode secret and restricted keys", () => {
    expect(isStripeTestMode("sk_test_abc")).toBe(true);
    expect(isStripeTestMode("rk_test_abc")).toBe(true);
  });

  it("is false for live keys and a missing key", () => {
    expect(isStripeTestMode("sk_live_abc")).toBe(false);
    expect(isStripeTestMode("rk_live_abc")).toBe(false);
    expect(isStripeTestMode(undefined)).toBe(false);
    expect(isStripeTestMode("")).toBe(false);
  });
});
