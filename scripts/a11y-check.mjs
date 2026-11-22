#!/usr/bin/env node
/**
 * Accessibility check: runs axe-core (WCAG 2.x A/AA) over the key pages, signed
 * out and as a seeded persona, in light and dark mode. Exits 1 on any
 * serious/critical violation. One-off tool, not part of `pnpm check`.
 *
 * Needs a running app plus the two packages below, which are NOT repo
 * dependencies (kept out on purpose):
 *   mkdir /tmp/a11y && cd /tmp/a11y && npm init -y && npm i axe-core playwright-core
 *   A11Y_DEPS=/tmp/a11y A11Y_BASE_URL=http://localhost:3000 node scripts/a11y-check.mjs
 * Browser: Playwright's chromium (A11Y_CHROMIUM overrides the executable path).
 * The signed-in pages need the local Supabase stack with the seeded personas.
 */
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.env.A11Y_DEPS ?? process.cwd(), "noop.js"));
const { chromium } = require("playwright-core");
const axeSource = require("node:fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const base = process.env.A11Y_BASE_URL ?? "http://localhost:3000";
const persona = process.env.A11Y_EMAIL ?? "peter@leetlog.test";

const publicPages = ["/home", "/login", "/privacy", "/terms"];
const appPages = ["/", "/tracker", "/patterns", "/graph", "/templates", "/account"];

const browser = await chromium.launch({ executablePath: process.env.A11Y_CHROMIUM });
let failures = 0;

async function scan(page, path, theme) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.evaluate(
    (t) => document.documentElement.classList.toggle("dark", t === "dark"),
    theme,
  );
  await page.waitForTimeout(400); // let colour transitions settle
  await page.addScriptTag({ content: axeSource });
  const { violations } = await page.evaluate(() =>
    axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }),
  );
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const minor = violations.length - bad.length;
  console.log(
    `${bad.length ? "FAIL" : "ok  "} ${theme.padEnd(5)} ${path}  serious/critical=${bad.length} other=${minor}`,
  );
  for (const v of violations) {
    console.log(`   [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length})`);
    for (const n of v.nodes.slice(0, 3)) {
      const d = n.any[0]?.data;
      const extra = d?.contrastRatio ? ` ${d.fgColor} on ${d.bgColor} = ${d.contrastRatio}` : "";
      console.log(`      ${n.target.join(" ")}${extra}\n         ${n.html.slice(0, 160)}`);
    }
  }
  failures += bad.length;
}

async function run(label, pages, signIn) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    if (signIn) {
      await page.goto(`${base}/login`);
      await page.locator(`[data-persona="${persona}"]`).click();
      await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
    }
    console.log(`\n== ${label} (${theme}) ==`);
    for (const p of pages) await scan(page, p, theme);
    await ctx.close();
  }
}

await run("signed out", publicPages, false);
await run("signed in", appPages, true);
await browser.close();
console.log(`\n${failures} serious/critical violation(s)`);
process.exit(failures ? 1 : 0);
