import { describe, expect, it } from "vitest";
import { goShortcut, NAV_ITEMS } from "./nav-items";

const item = (href: string) => {
  const found = NAV_ITEMS.find((nav) => nav.href === href);
  if (!found) throw new Error(href);
  return found;
};

describe("goShortcut", () => {
  it("names the page and spells the keys as chips, G then the page's key", () => {
    expect(goShortcut(item("/tracker"))).toEqual({
      label: "Go to Tracker",
      keys: ["G", "T"],
      ariaKeyShortcuts: "g t",
    });
  });

  it("uses the page's own key, even when it is G again", () => {
    expect(goShortcut(item("/graph")).keys).toEqual(["G", "G"]);
    expect(goShortcut(item("/templates")).ariaKeyShortcuts).toBe("g e");
  });
});
