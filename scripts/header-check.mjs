// Measures the page header of the five list pages (Tracker, Templates, Patterns, Graph, Library): the title
// and the search field must sit on exactly the same pixels on all of them, at every width, also
// for a Free user who sees the problem-limit notice, and in each page's loading shell (shown on a
// sidebar click while the data is held back). Exits 1 on any difference. One-off tool, not
// part of `pnpm check`; needs a running server with the persona login and the local seed.
//
//   node scripts/header-check.mjs [baseUrl]
//
// Uses the `playwright` package; set PLAYWRIGHT_MODULE_DIR to a folder whose node_modules holds it.

import { createRequire } from "node:module";

const base = process.argv[2] ?? "http://localhost:3000";
const require = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd()}/`);
const { chromium } = require("playwright");

const PAGES = ["/tracker", "/templates", "/patterns", "/graph", "/library"];
const WIDTHS = [390, 768, 1024, 1280, 1680];
const PERSONAS = ["peter@leetlog.test", "frank@leetlog.test"];

const SHELL_WIDTHS = [390, 1280];

/** Where the header's parts are, as one comparable string. */
async function measure(page) {
  const search = await rect(page, 'label:has(input[aria-label^="Search"])');
  const title = await rect(page, "[data-page-header] h1");
  const header = await rect(page, "[data-page-header] > div:first-child");
  // The titles are different words, so their width is not compared.
  return JSON.stringify({
    title: [title.x, title.y, title.height],
    row: [header.x, header.y, header.width, header.height],
    search: [search.x, search.y, search.width, search.height],
  });
}

/** The loading shell of `path`: a sidebar click from the dashboard, its data held back meanwhile. */
async function measureShell(page, path) {
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  const hold = async (route) => {
    const headers = route.request().headers();
    if (headers.rsc && !headers["next-router-prefetch"]) await held;
    await route.continue().catch(() => {});
  };
  const matcher = (url) => url.pathname === path;
  await page.route(matcher, hold);
  await page.locator(`nav a[href="${path}"]:visible`).first().click();
  await page.locator("output", { hasText: "Loading" }).waitFor({ timeout: 10000 });
  const shell = await measure(page);
  release();
  await page.unroute(matcher, hold);
  return shell;
}

const rect = async (page, selector) => {
  // The Graph's title is shown by its loading shell first.
  const locator = page.locator(selector).first();
  await locator.waitFor();
  return locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
};

// Real scrollbars: a page that scrolls itself would push its right edge in.
const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
let failures = 0;
for (const persona of PERSONAS) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator(`[data-persona="${persona}"]`).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 60000 });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const seen = {};
    for (const path of PAGES) {
      await page.goto(base + path, { waitUntil: "networkidle" });
      // The Graph's view loads after its shell: measure the real one.
      if (path === "/graph") await page.locator("canvas").waitFor();
      seen[path] = await measure(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      if (overflow) {
        failures++;
        console.log(`FAIL ${persona} ${width}px ${path} scrolls sideways`);
      }
    }
    if (SHELL_WIDTHS.includes(width))
      for (const path of PAGES) seen[`${path} loading`] = await measureShell(page, path);
    const same = new Set(Object.values(seen)).size === 1;
    if (!same) failures++;
    console.log(`${same ? "ok  " : "FAIL"} ${persona} ${width}px ${same ? seen["/tracker"] : ""}`);
    if (!same)
      for (const [key, value] of Object.entries(seen))
        console.log(`     ${key.padEnd(19)} ${value}`);
  }
  await context.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
