import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  INSTALL_DESCRIPTION,
  INSTALL_STEPS,
  INSTALL_UPDATES_LINE,
  InstallAppCard,
} from "./install-app";

const path = (platformWord: string) =>
  INSTALL_STEPS.find((p) => p.platform.includes(platformWord))?.steps.join(" → ");

describe("Install app steps", () => {
  it("give every platform at least one step", () => {
    expect(INSTALL_STEPS.length).toBeGreaterThan(0);
    for (const { steps } of INSTALL_STEPS) {
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) expect(step.trim()).not.toBe("");
    }
  });

  it("use the browser-native path per platform (ADR 0017)", () => {
    expect(path("iPhone")).toBe("Share → Add to Home Screen");
    expect(path("Android")).toBe("⋮ → Install app");
    expect(path("Desktop")).toMatch(/install icon in the address bar/i);
    expect(path("Mac Safari")).toBe("File → Add to Dock");
  });

  it("name Brave wherever it installs the same way", () => {
    for (const word of ["iPhone", "Android", "Desktop"]) {
      expect(INSTALL_STEPS.find((p) => p.platform.includes(word))?.platform).toContain("Brave");
    }
  });

  it("say updates need no reinstall", () => {
    expect(INSTALL_UPDATES_LINE).toMatch(/no reinstall/);
  });

  it("match docs/install.md row for row", () => {
    const doc = readFileSync("docs/install.md", "utf8");
    for (const { platform, steps } of INSTALL_STEPS) {
      expect(doc).toContain(`| ${platform} | ${steps.join(" → ")} |`);
    }
    expect(doc).toContain(INSTALL_UPDATES_LINE);
  });
});

describe("Install App card", () => {
  const html = renderToStaticMarkup(createElement(InstallAppCard));
  const summary = html.slice(html.indexOf("<summary"), html.indexOf("</summary>"));

  it("shows the title and the one-line description while collapsed", () => {
    expect(summary).toContain("Install App");
    expect(summary).toContain(INSTALL_DESCRIPTION);
  });

  it("keeps the steps behind the expand", () => {
    expect(summary).not.toContain("Add to Home Screen");
    expect(html).toContain("Add to Home Screen");
    // The steps read as one path to a screen reader.
    expect(html).toMatch(/Share<\/span>.*→.*Add to Home Screen/);
  });
});

describe("Install app placement", () => {
  const settings = readFileSync("src/app/(app)/settings/page.tsx", "utf8");
  const account = readFileSync("src/app/(app)/account/page.tsx", "utf8");

  it("ends the Settings page, followed only by Connect an Agent", () => {
    const jsx = settings.slice(settings.indexOf("return ("));
    expect(jsx.indexOf("<InstallAppCard")).toBeGreaterThan(jsx.indexOf("<ThemeCard"));
    expect(jsx.slice(jsx.indexOf("<InstallAppCard"))).not.toMatch(/<Card\b/);
    expect(jsx.indexOf("<ConnectAgentCard")).toBeGreaterThan(jsx.indexOf("<InstallAppCard"));
  });

  it("is gone from Account", () => {
    expect(account).not.toContain("InstallAppCard");
  });
});
