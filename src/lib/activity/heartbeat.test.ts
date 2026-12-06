import { describe, expect, it } from "vitest";
import { HEARTBEAT_MS, shouldPing } from "./heartbeat";

const now = 1_000_000;

describe("shouldPing", () => {
  it("pings when visible with recent input", () => {
    expect(shouldPing({ visible: true, lastInputAt: now - 5_000, now })).toBe(true);
  });

  it("pings at exactly the 60 s edge", () => {
    expect(shouldPing({ visible: true, lastInputAt: now - HEARTBEAT_MS, now })).toBe(true);
  });

  it("does not ping while hidden", () => {
    expect(shouldPing({ visible: false, lastInputAt: now - 1_000, now })).toBe(false);
  });

  it("does not ping when idle for more than 60 s", () => {
    expect(shouldPing({ visible: true, lastInputAt: now - HEARTBEAT_MS - 1, now })).toBe(false);
  });

  it("does not ping without any input", () => {
    expect(shouldPing({ visible: true, lastInputAt: null, now })).toBe(false);
  });
});
