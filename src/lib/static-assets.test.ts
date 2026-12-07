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

/** GET handlers that act: a <Link> to one would run it when prefetched (scrolled into view). */
const ACTING_ROUTES = ["/checkout", "/demo", "/demo/exit", "/auth/signout", "/auth/callback"];

/** Every `<Link ...>` opening tag: its `href` source (literal, template or expression). */
function linkHrefs(text: string) {
  return [...text.matchAll(/<Link\b([^>]*?)>/g)].map((match) => ({
    href: /\bhref=(\{[^}]*\}|"[^"]*")/.exec(match[1])?.[1] ?? "",
    prefetchOff: /prefetch=\{false\}/.test(match[1]),
  }));
}

/** An href that names an acting route exactly, or followed by `?`, `#` or `${`. */
function actsOnPrefetch(href: string) {
  return ACTING_ROUTES.some((route) => new RegExp(`["\`]${route}(["\`?#]|\\$\\{)`).test(href));
}

const linksIn = (text: string) =>
  linkHrefs(text).filter(({ href, prefetchOff }) => !prefetchOff && actsOnPrefetch(href));

describe("links", () => {
  it("never point a prefetching <Link> at a route that acts", () => {
    const offenders = sources.flatMap(({ path, text }) =>
      linksIn(text).map(({ href }) => `${path}: ${href}`),
    );
    expect(offenders).toEqual([]);
  });

  it("are reviewed when the target is computed: a variable could hold /checkout", () => {
    // A new <Link href={someVariable}> fails here until it is checked and listed.
    const REVIEWED = [
      "components/shell/error-view.tsx", // a page path from the error boundary
      "components/shell/nav.tsx", // the sidebar's fixed pages
      "features/landing/pricing.tsx", // /checkout goes to a plain <a>, see the card
      "features/landing/landing-footer.tsx", // fixed legal pages and mailto
      "app/login/page.tsx", // the mode switch: /login?mode=...
      "features/links/links-panel.tsx", // item pages
      "components/ui/annotation.tsx", // the offer's fixed settings link
    ];
    const computed = sources.flatMap(({ path, text }) =>
      linkHrefs(text)
        .filter(({ href }) => /^\{[A-Za-z.[\]0-9]+\}$/.test(href))
        .map(() => path),
    );
    expect([...new Set(computed)].filter((path) => !REVIEWED.includes(path))).toEqual([]);
    const pricing = sources.find(({ path }) => path.endsWith("landing/pricing.tsx"))?.text;
    expect(pricing).toMatch(/href\.startsWith\("\/checkout"\)/);
  });

  it.each([
    ['<Link href="/checkout?plan=pro">', true],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: JSX source under test
    ["<Link href={`/checkout?plan=${plan}`}>", true],
    ['<Link href="/checkout">', true],
    ['<Link href="/demo/exit">', true],
    ['<Link className="x" href="/auth/signout">', true],
    ['<Link href="/demo-mode">', false],
    ['<Link href="/democracy">', false],
    ['<Link href="/checkouts">', false],
    ['<Link prefetch={false} href="/checkout">', false],
  ])("flag %s: %s", (tag, flagged) => {
    expect(linksIn(tag).length > 0).toBe(flagged);
  });
});
