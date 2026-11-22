import { describe, expect, it } from "vitest";
import { ENTITY_HREF } from "@/lib/links";
import nextConfig from "../../../next.config";
import { findEntry, NEW_ENTRY, readEditor, sameDraft, withEditor } from "./editor-url";

const read = (query: string, kind: "template" | "pattern" = "template") =>
  readEditor(new URLSearchParams(query), kind);

describe("the Editor's address", () => {
  it("names the open item in the query string of its own page", () => {
    expect(read("?template=abc")).toBe("abc");
    expect(read("?pattern=abc")).toBeNull();
    expect(read("?template=")).toBeNull();
    expect(read("")).toBeNull();
  });

  it("opens a new item", () => {
    expect(read("?new=1")).toBe(NEW_ENTRY);
    expect(read("?new")).toBe(NEW_ENTRY);
  });

  it("keeps the rest of the page's query when opening and closing", () => {
    expect(withEditor("?topic=t1", "pattern", "abc")).toBe("?topic=t1&pattern=abc");
    expect(withEditor("?topic=t1&pattern=abc", "pattern", null)).toBe("?topic=t1");
    expect(withEditor("?pattern=abc&edit=1", "pattern", null)).toBe("");
  });

  it("has one item open at a time", () => {
    expect(withEditor("?new=1", "template", "abc")).toBe("?template=abc");
    expect(withEditor("?template=abc", "template", NEW_ENTRY)).toBe("?new=1");
  });

  it("is where in-app links and graph nodes go", () => {
    const search = (href: string) => new URL(href, "http://x").search;
    expect(read(search(ENTITY_HREF.template("id-1")))).toBe("id-1");
    expect(read(search(ENTITY_HREF.pattern("id-2")), "pattern")).toBe("id-2");
  });
});

describe("sameDraft", () => {
  it("treats an emptied field like one that was never filled", () => {
    expect(sameDraft({ why: "" }, { why: null })).toBe(true);
  });
  it("sees a real change", () => {
    expect(sameDraft({ why: "x" }, { why: null })).toBe(false);
    expect(sameDraft([{ title: "a" }], [{ title: "a" }, { title: "b" }])).toBe(false);
  });
});

describe("findEntry", () => {
  const entries = [
    { id: "id-1", slug: "hash-map" },
    { id: "id-2", slug: null },
  ];
  it("finds by id, and by slug for old links", () => {
    expect(findEntry(entries, "id-2")?.id).toBe("id-2");
    expect(findEntry(entries, "hash-map")?.id).toBe("id-1");
  });
  it("finds nothing for an unknown or empty target", () => {
    expect(findEntry(entries, "gone")).toBeNull();
    expect(findEntry(entries, null)).toBeNull();
    expect(findEntry(entries, NEW_ENTRY)).toBeNull();
  });
});

describe("old page addresses", () => {
  it("redirect to the Editor, temporarily", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const byPath = Object.fromEntries(
      (redirects as { source: string; destination: string; permanent: boolean }[]).map((item) => [
        item.source,
        item,
      ]),
    );
    expect(byPath["/templates/:ref"].destination).toBe("/templates?template=:ref");
    expect(byPath["/patterns/:ref"].destination).toBe("/patterns?pattern=:ref");
    for (const item of Object.values(byPath)) expect(item.permanent).toBe(false);
  });
});
