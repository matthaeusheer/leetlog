import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrowserExtensionCard, EXTENSION_STEPS } from "./browser-extension";

describe("Browser extension steps", () => {
  it("load the unzipped download unpacked, in Chrome and in Brave", () => {
    const path = (browser: string) =>
      EXTENSION_STEPS.find((p) => p.browser === browser)?.steps.join(" → ");
    expect(path("Chrome")).toBe(
      "Unzip → chrome://extensions → Developer mode → Load unpacked → the unzipped folder",
    );
    expect(path("Brave")).toBe(
      "Unzip → brave://extensions → Developer mode → Load unpacked → the unzipped folder",
    );
  });
});

describe("Browser extension card", () => {
  const html = renderToStaticMarkup(createElement(BrowserExtensionCard));
  const summary = html.slice(html.indexOf("<summary"), html.indexOf("</summary>"));

  it("shows the title and one line while collapsed", () => {
    expect(summary).toContain("Browser extension");
    expect(summary).toContain("leetlog.dev");
  });

  it("keeps the download and the steps behind the expand", () => {
    expect(summary).not.toContain("Download");
    expect(html).toMatch(/<a[^>]*href="\/extension\/leetlog-extension\.zip"[^>]*download/);
    expect(html).toContain("Load unpacked");
    expect(html).toContain("the Log panel opens when it&#x27;s Accepted");
  });
});

describe("Browser extension placement", () => {
  const settings = readFileSync("src/app/(app)/settings/page.tsx", "utf8");

  it("follows Install app on Settings", () => {
    const jsx = settings.slice(settings.indexOf("return ("));
    expect(jsx.indexOf("<BrowserExtensionCard")).toBeGreaterThan(jsx.indexOf("<InstallAppCard"));
  });
});
