import { describe, expect, it } from "vitest";
import { appRoutes, findLinks, judgeStatus, linkKind, matchesRoute, pathOf } from "./link-check";

const routes = [
  [],
  ["settings"],
  ["oauth", "consent"],
  ["library", "[slug]"],
  ["docs", "[[...rest]]"],
];

describe("matchesRoute", () => {
  it("matches static, dynamic and optional catch-all routes", () => {
    expect(matchesRoute("/", routes)).toBe(true);
    expect(matchesRoute("/settings", routes)).toBe(true);
    expect(matchesRoute("/library/two-pointers", routes)).toBe(true);
    expect(matchesRoute("/docs", routes)).toBe(true);
    expect(matchesRoute("/docs/a/b", routes)).toBe(true);
  });

  it("refuses paths no route serves", () => {
    expect(matchesRoute("/setting", routes)).toBe(false);
    expect(matchesRoute("/settings/extra", routes)).toBe(false);
    expect(matchesRoute("/library", routes)).toBe(false);
  });
});

describe("linkKind and pathOf", () => {
  it("sorts hrefs into what to check", () => {
    expect(linkKind("/tracker?problem=1")).toBe("internal");
    expect(linkKind("https://code.claude.com/docs/en/mcp")).toBe("external");
    expect(linkKind("mailto:support@leetlog.dev")).toBe("skip");
    expect(linkKind("#pricing")).toBe("skip");
    expect(linkKind("//evil.com")).toBe("skip");
    expect(pathOf("/login?mode=signup#x")).toBe("/login");
  });
});

describe("judgeStatus", () => {
  it("fails gone and failing pages, warns on bot refusals", () => {
    expect(judgeStatus(200)).toBe("ok");
    expect(judgeStatus(404)).toBe("broken");
    expect(judgeStatus(500)).toBe("broken");
    expect(judgeStatus(403)).toBe("warn");
  });
});

describe("LeetLog's own links", () => {
  const appRoutesFound = appRoutes("src/app");
  const internal = findLinks("src").filter((link) => linkKind(link.href) === "internal");

  it("finds the app's routes and links", () => {
    expect(appRoutesFound.length).toBeGreaterThan(10);
    expect(internal.length).toBeGreaterThan(10);
  });

  it("every internal link leads to a route", () => {
    const broken = internal.filter((link) => !matchesRoute(pathOf(link.href), appRoutesFound));
    expect(broken).toEqual([]);
  });
});
