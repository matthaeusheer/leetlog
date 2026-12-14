import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BrowserExtensionCard,
  EXTENSION_BETA,
  EXTENSION_BRAVE,
  EXTENSION_STEPS,
} from "./browser-extension";

describe("Browser Extension steps", () => {
  it("load the unzipped download unpacked in Developer mode, in Chrome and in Brave", () => {
    const text = EXTENSION_STEPS.map(({ text, code }) => [text, code].filter(Boolean).join(" "));
    expect(text).toEqual([
      "Unzip the download",
      "Open chrome://extensions",
      "Turn on Developer mode",
      "Load unpacked → the unzipped folder",
      "Optional: pin leetlog.dev from the puzzle icon in the toolbar",
    ]);
    expect(EXTENSION_BRAVE.code).toBe("brave://extensions");
  });
});

describe("Browser Extension card", () => {
  const html = renderToStaticMarkup(createElement(BrowserExtensionCard));
  const summary = html.slice(html.indexOf("<summary"), html.indexOf("</summary>"));

  it("shows the title, a Beta badge and one line while collapsed", () => {
    expect(summary).toContain("Browser Extension");
    expect(summary).toContain(">Beta<");
    expect(summary).toContain("LeetCode and NeetCode");
  });

  it("keeps the download and the steps behind the expand", () => {
    expect(summary).not.toContain("Download");
    expect(html).toMatch(/<a[^>]*href="\/extension\/leetlog-extension\.zip"[^>]*download/);
    expect(html).toContain("Load unpacked");
    expect(html).toContain(EXTENSION_BETA);
    expect(html).toContain("the Log panel opens when it&#x27;s Accepted");
  });
});

describe("Browser Extension placement", () => {
  const settings = readFileSync("src/app/(app)/settings/page.tsx", "utf8");

  it("follows Install App on Settings", () => {
    const jsx = settings.slice(settings.indexOf("return ("));
    expect(jsx.indexOf("<BrowserExtensionCard")).toBeGreaterThan(jsx.indexOf("<InstallAppCard"));
  });
});
