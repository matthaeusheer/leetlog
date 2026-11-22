import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { IMAGE_QUALITIES } from "./static-assets";

const src = join(import.meta.dirname, "..");
const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".tsx"))
  .map((path) => ({ path, text: readFileSync(join(src, path), "utf8") }));

describe("next/image", () => {
  it("only asks for configured qualities", () => {
    const used = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/quality=\{(\d+)\}/g)].map((match) => ({ path, quality: +match[1] })),
    );
    expect(used.length).toBeGreaterThan(0);
    expect(
      used.filter(({ quality }) => !(IMAGE_QUALITIES as readonly number[]).includes(quality)),
    ).toEqual([]);
  });
});

describe("links", () => {
  // A <Link> is prefetched when it scrolls into view. These are GET handlers that act
  // (open a Stripe session, start or end the demo), so they must be plain <a> links.
  it("never prefetch a route that does something", () => {
    const acting = /<Link\b[^>]*href="\/(checkout|demo|auth\/)/;
    expect(sources.filter(({ text }) => acting.test(text)).map(({ path }) => path)).toEqual([]);
  });
});
