import { describe, expect, it } from "vitest";
import { missingExtensionText } from "./missing-extension";

describe("missingExtensionText: what the Import page says without the Extension", () => {
  it("on leetlog.dev, says to install or update it in Settings", () => {
    expect(missingExtensionText("leetlog.dev")).toBe(
      "It reads your history on LeetCode and NeetCode. Install or update it in Settings, then reload this page.",
    );
  });

  it("on any other site, names the site whose copy is needed", () => {
    expect(missingExtensionText("test.leetlog.dev")).toBe(
      "It reads your history on LeetCode and NeetCode. Install the copy for test.leetlog.dev in Settings, then reload this page.",
    );
    expect(missingExtensionText("localhost:3000")).toBe(
      "It reads your history on LeetCode and NeetCode. Install the copy for localhost:3000 in Settings, then reload this page.",
    );
  });
});
