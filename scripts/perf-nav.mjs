#!/usr/bin/env node
/**
 * Navigation speed of the signed-in app (docs/specs/navigation-speed.md).
 *
 *   pnpm seed:perf --problems 600 --attempts 900
 *   pnpm build && pnpm start -p 3210
 *   PERF_DEPS=/tmp/perf PERF_CHROMIUM=<chromium> node --env-file-if-exists=.env.local --env-file-if-exists=.env.development.local scripts/perf-nav.mjs http://localhost:3210
 *
 * Measures, as the perf user: (1) the server response time and HTML size of each page, and
 * (2) clicking through the sidebar in a real browser: time until the new page's title shows
 * ("feedback") and until its data is in ("full", no `[data-skeleton]` left). Needs the
 * packages below, which are not repo dependencies: `npm i playwright-core` in PERF_DEPS.
 */
import { createRequire } from "node:module";
import { join } from "node:path";
import { createServerClient } from "@supabase/ssr";

const require = createRequire(join(process.env.PERF_DEPS ?? process.cwd(), "noop.js"));
const { chromium } = require("playwright-core");

const base = process.argv[2] ?? "http://localhost:3000";
const jar = new Map();
const supabase = createServerClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  },
);
const { error } = await supabase.auth.signInWithPassword({
  email: "perf@leetlog.test",
  password: "leetlog-dev-password",
});
if (error) throw new Error(`Sign-in failed (run pnpm seed:perf): ${error.message}`);
const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

console.log("\nServer: response time (median of 6) and HTML size");
for (const path of ["/", "/tracker", "/templates", "/patterns"]) {
  const times = [];
  let bytes = 0;
  for (let i = 0; i < 7; i++) {
    const started = performance.now();
    const response = await fetch(base + path, {
      headers: { cookie, connection: "close" },
      redirect: "manual",
    });
    const body = await response.arrayBuffer();
    if (response.status !== 200) throw new Error(`${path} answered ${response.status}`);
    if (i > 0) times.push(performance.now() - started);
    bytes = body.byteLength;
  }
  console.log(
    `  ${path.padEnd(11)} ${median(times).toFixed(0).padStart(5)} ms  ${(bytes / 1024).toFixed(0).padStart(5)} KB`,
  );
}

const browser = await chromium.launch({ executablePath: process.env.PERF_CHROMIUM });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const host = new URL(base).hostname;
await context.addCookies(
  [...jar].map(([name, value]) => ({ name, value, domain: host, path: "/" })),
);
const page = await context.newPage();

const TITLES = { "/": "Dashboard", "/tracker": "Tracker", "/templates": "Templates" };
const STEPS = ["/tracker", "/templates", "/", "/tracker", "/templates", "/"];

async function load(path, settle = 2500) {
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(settle); // Let prefetches settle, as they would for a user who pauses.
}

async function click(path) {
  const href = path;
  const link = page.locator(`nav a[href="${href}"]:visible`).first();
  const title = TITLES[path];
  await page.evaluate(
    ({ title }) => {
      window.__nav = { t0: performance.now(), feedback: null, full: null };
      const check = () => {
        const h1 = document.querySelector("main h1")?.textContent?.trim();
        const state = window.__nav;
        if (h1 === title && state.feedback === null) state.feedback = performance.now() - state.t0;
        if (h1 === title && !document.querySelector("main [data-skeleton]")) {
          state.full = performance.now() - state.t0;
          return;
        }
        requestAnimationFrame(check);
      };
      // Armed on click, not now: re-set t0 in the capture phase of the click.
      document.addEventListener(
        "click",
        () => {
          window.__nav.t0 = performance.now();
          requestAnimationFrame(check);
        },
        { capture: true, once: true },
      );
    },
    { title },
  );
  await link.hover();
  await page.waitForTimeout(150);
  await link.click();
  await page.waitForFunction(() => window.__nav.full !== null, null, { timeout: 30000 });
  const result = await page.evaluate(() => window.__nav);
  await page.waitForTimeout(500);
  return result;
}

console.log("\nBrowser: sidebar click -> title shown (feedback) / data shown (full), ms");
await load("/");
let at = "/";
for (const step of STEPS) {
  const { feedback, full } = await click(step);
  console.log(
    `  ${at.padEnd(11)} -> ${step.padEnd(11)} feedback ${feedback.toFixed(0).padStart(5)}   full ${full.toFixed(0).padStart(5)}`,
  );
  at = step;
}

console.log(
  "\nBrowser, impatient: click 600 ms after the page loaded (data not prefetched yet), ms",
);
for (const step of ["/tracker", "/templates", "/"]) {
  await load(step === "/" ? "/tracker" : "/", 600);
  const { feedback, full } = await click(step);
  console.log(
    `  cold -> ${step.padEnd(11)} feedback ${feedback.toFixed(0).padStart(5)}   full ${full.toFixed(0).padStart(5)}`,
  );
}
await browser.close();
