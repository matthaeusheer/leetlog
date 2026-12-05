import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth/safe-next";
import { setupHref } from "./setup-links";

describe("setupHref (landing → Settings card)", () => {
  it("goes straight to the card when signed in", () => {
    expect(setupHref("browser-extension", true)).toBe("/settings#browser-extension");
  });

  it("goes through Log in when signed out, and comes back to the card", () => {
    const href = setupHref("connect-agent", false);
    expect(href).toBe("/login?next=%2Fsettings%23connect-agent");
    const next = new URL(href, "https://leetlog.dev").searchParams.get("next");
    expect(safeNext(next)).toBe("/settings#connect-agent");
  });
});
