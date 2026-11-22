import { describe, expect, it } from "vitest";
import { checkDisplayName, defaultDisplayName, displayNameChanged } from "./display-name";

describe("checkDisplayName", () => {
  it("trims, keeps the case and collapses inner whitespace", () => {
    expect(checkDisplayName("  Alice_1 ")).toEqual({ ok: true, value: "Alice_1" });
    expect(checkDisplayName("  Peter   Pan ")).toEqual({ ok: true, value: "Peter Pan" });
    expect(checkDisplayName("Peter\t Pan")).toEqual({ ok: true, value: "Peter Pan" });
  });
  it.each(["Peter Pan", "José Álvarez", "O'Brien", "Dr. Who", "日本語"])("accepts %j", (name) => {
    expect(checkDisplayName(name).ok).toBe(true);
  });
  it.each(["a", "", "   ", "x\u0007y"])("rejects %j", (name) => {
    expect(checkDisplayName(name).ok).toBe(false);
  });
  it("counts characters as code points, like the database: an emoji is one", () => {
    expect(checkDisplayName("😀".repeat(30)).ok).toBe(false); // no letters or numbers
    expect(checkDisplayName(`${"😀".repeat(29)}a`).ok).toBe(true); // 30 code points, 59 UTF-16 units
    expect(checkDisplayName(`${"😀".repeat(30)}a`).ok).toBe(false);
    expect(checkDisplayName("a😀").ok).toBe(true);
  });
  it.each([
    ["zero-width space", "Pe\u200Bter"],
    ["zero-width joiner", "Pe\u200Dter"],
    ["right-to-left override", "\u202Eretep"],
    ["word joiner", "Pe\u2060ter"],
    ["Hangul filler", "\u3164\u3164"],
    ["braille blank", "\u2800\u2800"],
    ["only punctuation", "!!"],
  ])("rejects %s", (_label, name) => {
    expect(checkDisplayName(name).ok).toBe(false);
  });
  it("strips a BOM at the ends as whitespace", () => {
    expect(checkDisplayName("\uFEFFPeter")).toEqual({ ok: true, value: "Peter" });
  });
  it("rejects over 30 characters, counted after collapsing", () => {
    expect(checkDisplayName("a".repeat(31)).ok).toBe(false);
    expect(checkDisplayName("a".repeat(30)).ok).toBe(true);
    expect(checkDisplayName(`${"a".repeat(14)}      ${"b".repeat(15)}`).ok).toBe(true);
  });
});

describe("displayNameChanged", () => {
  it("counts a case-only rename as a change, so it can be saved", () => {
    expect(displayNameChanged("Peter", "peter")).toBe(true);
  });
  it("is false for the same name, ignoring surrounding and repeated spaces", () => {
    expect(displayNameChanged(" Peter  Pan ", "Peter Pan")).toBe(false);
  });
  it("is true for any other name", () => {
    expect(displayNameChanged("pete", "peter")).toBe(true);
  });
});

describe("defaultDisplayName", () => {
  it("uses the email local part", () => {
    expect(defaultDisplayName("Matt.Heer@example.com")).toBe("matt-heer");
  });
  it("falls back when too short", () => {
    expect(defaultDisplayName("+@example.com")).toBe("user");
  });
  it("always passes the check", () => {
    for (const email of ["a@b.c", "x.y+tag@z.io", "___@z.io", `${"q".repeat(60)}@z.io`]) {
      expect(checkDisplayName(defaultDisplayName(email)).ok).toBe(true);
    }
  });
});
