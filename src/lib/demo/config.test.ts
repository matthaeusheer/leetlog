import { describe, expect, it } from "vitest";
import { isDemoEnabled, pickViewerKind } from "./config";

describe("isDemoEnabled", () => {
  it("is off unless explicitly enabled", () => {
    expect(isDemoEnabled({})).toBe(false);
    expect(isDemoEnabled({ DEMO_ENABLED: "" })).toBe(false);
    expect(isDemoEnabled({ DEMO_ENABLED: "false" })).toBe(false);
    expect(isDemoEnabled({ DEMO_ENABLED: "yes" })).toBe(false);
  });
  it("accepts true and 1", () => {
    expect(isDemoEnabled({ DEMO_ENABLED: "true" })).toBe(true);
    expect(isDemoEnabled({ DEMO_ENABLED: " TRUE " })).toBe(true);
    expect(isDemoEnabled({ DEMO_ENABLED: "1" })).toBe(true);
  });
});

describe("pickViewerKind", () => {
  it("a real session beats the demo cookie", () => {
    expect(pickViewerKind({ hasSession: true, demoCookie: true, demoEnabled: true })).toBe("user");
  });
  it("uses the demo only with cookie and flag", () => {
    expect(pickViewerKind({ hasSession: false, demoCookie: true, demoEnabled: true })).toBe("demo");
    expect(pickViewerKind({ hasSession: false, demoCookie: true, demoEnabled: false })).toBeNull();
    expect(pickViewerKind({ hasSession: false, demoCookie: false, demoEnabled: true })).toBeNull();
  });
});
