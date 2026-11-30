import { describe, expect, it } from "vitest";
import { INSTALL_STEPS, INSTALL_UPDATES_LINE } from "./install-app";

describe("Install app steps", () => {
  it("cover iPhone, Android, desktop Chromium and Mac Safari with the browser-native path", () => {
    expect(INSTALL_STEPS).toEqual([
      { platform: "iPhone / iPad (Safari, Chrome, Brave)", steps: ["Share", "Add to Home Screen"] },
      { platform: "Android (Chrome, Brave)", steps: ["⋮", "Install app"] },
      { platform: "Desktop Chrome, Edge, Brave", steps: ["Install icon in the address bar"] },
      { platform: "Mac Safari", steps: ["File", "Add to Dock"] },
    ]);
  });

  it("say updates need no reinstall", () => {
    expect(INSTALL_UPDATES_LINE).toBe("Updates arrive on their own; no reinstall needed.");
  });
});
