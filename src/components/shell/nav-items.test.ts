import { describe, expect, it } from "vitest";
import { goShortcut, NAV_ITEMS, navItems } from "./nav-items";

const item = (href: string) => {
  const found = NAV_ITEMS.find((nav) => nav.href === href);
  if (!found) throw new Error(href);
  return found;
};

describe("NAV_ITEMS", () => {
  it("lists the views in order, Goal after Graph", () => {
    expect(NAV_ITEMS.map((nav) => nav.label)).toEqual([
      "Dashboard",
      "Tracker",
      "Templates",
      "Patterns",
      "Graph",
      "Goal",
      "Library",
    ]);
  });

  it("shows Goal only to Assessment users", () => {
    expect(navItems(false).map((nav) => nav.label)).not.toContain("Goal");
    expect(navItems(true).map((nav) => nav.label)).toContain("Goal");
  });

  it("gives every view its own key", () => {
    const keys = NAV_ITEMS.map((nav) => nav.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("goShortcut", () => {
  it("names the page and spells the keys as chips, G then the page's key", () => {
    expect(goShortcut(item("/tracker"))).toEqual({
      label: "Go to Tracker",
      keys: ["G", "T"],
    });
  });

  it("uses the page's own key, even when it is G again", () => {
    expect(goShortcut(item("/graph")).keys).toEqual(["G", "G"]);
    expect(goShortcut(item("/templates")).keys).toEqual(["G", "E"]);
    expect(goShortcut(item("/goal"))).toEqual({ label: "Go to Goal", keys: ["G", "O"] });
  });
});
