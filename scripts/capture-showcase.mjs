// Re-captures the landing "See it in action" screenshots (docs/design.md, "Landing showcase").
//
//   node scripts/capture-showcase.mjs <baseUrl> [--persona peter@leetlog.test] [--shots <dir>] [--allow-demo-port]
//
// The URL is required and must be 127.0.0.1 or localhost; port 3000 (the demo server) is refused
// unless --allow-demo-port is given. Signs in as a seeded test persona (default Peter: display name
// "Peter", Redo rows, and solve times for Easy, Medium and Hard that converge over the 14 weeks)
// through the login page's dev login, so the shots show the real app chrome of a signed-in
// user: no demo banner, the user menu with the display name, the Feedback button, every card. That needs a server built
// or started with NEXT_PUBLIC_DEV_LOGIN=true against the local Supabase stack (`pnpm demo:serve`, or
// `next dev` with ALLOWED_EMAILS empty) and the persona seed applied, and with
// FEEDBACK_GITHUB_APP_ID / FEEDBACK_GITHUB_APP_PRIVATE_KEY set (placeholders do: nothing is sent)
// so the nav shows Feedback. All views are rendered and
// checked first and only then written, all or nothing, into public/landing/ of this repo (found from
// this file, not from the current directory). Uses `playwright` or `playwright-core` and a Chromium
// (set PLAYWRIGHT_MODULE_DIR to a node_modules folder that holds one) and `sharp` (shipped with Next.js).
//
// Writes public/landing/showcase-<view>.webp: dark theme, a 1440x960 viewport (3:2, a laptop
// screen) at deviceScaleFactor 2 (2880x1920). The Dashboard is scrolled so its heatmap card sits at
// the top, which puts Topics, Recent and the Solve time trend in the frame; the capture fails if
// the chart is not wholly in view. Only the framework's dev badge is hidden; the platform reads as
// a Mac (⌘K hints) and nothing is focused.
// If you change the viewport, update `SHOWCASE_VIEWS` in src/features/landing/showcase-data.ts.
// The Graph layout is deterministic (seeded start, fixed ticks); the Dashboard shows relative dates,
// the streak and the year, so the same day, the same data and the same sharp version give the same
// bytes.

import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { captureAll, parseArgs } from "./lib/showcase-capture.mjs";

const root = join(import.meta.dirname, "..");

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`capture-showcase: ${error.message}`);
  process.exit(2);
}
const { base, persona, shotDir } = options;

const VIEWPORT = { width: 1440, height: 960 };
const SCALE = 2;
/** Room above the card scrolled to the top, like the page's own gap between cards. */
const SCROLL_MARGIN = 16;
const OUT_DIR = join(root, "public/landing");
const WEBP_QUALITY = 80;

const VIEWS = [
  // The chart and the heatmap are client islands: wait for them, not for a timer.
  {
    name: "dashboard",
    path: "/",
    ready: 'svg[role="group"] rect[role="img"]',
    // The heatmap card at the top: the Solve time trend at the bottom of Recent fits below it.
    top: 'svg[aria-label^="Attempts per day"]',
    inView: '[role="group"][aria-label^="Median solve time"]',
    settleMs: 1500,
  },
  { name: "tracker", path: "/tracker", ready: "table tbody tr", settleMs: 1000 },
  { name: "graph", path: "/graph", ready: "canvas", settleMs: 1500 },
  // Assessment users only (Peter is one in the seed).
  { name: "goal", path: "/goal", ready: "main h1", settleMs: 1000 },
];

const require = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? root}/`);
function loadChromium() {
  try {
    return require("playwright").chromium;
  } catch {
    return require("playwright-core").chromium;
  }
}

function loadSharp() {
  try {
    return require("sharp");
  } catch {
    const store = join(root, "node_modules/.pnpm");
    const dir = readdirSync(store).find((entry) => entry.startsWith("sharp@"));
    if (!dir) throw new Error("sharp not found; run `pnpm install` first");
    return createRequire(`${store}/${dir}/node_modules/`)("sharp");
  }
}
const sharp = loadSharp();

mkdirSync(OUT_DIR, { recursive: true });
if (shotDir) mkdirSync(shotDir, { recursive: true });

const browser = await loadChromium().launch();
try {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  // The app's own theme switch (localStorage, see src/components/shell/theme.tsx).
  await context.addInitScript(() => localStorage.setItem("leetlog-theme", "dark"));
  // Shortcut hints as most visitors see them (⌘K, not Ctrl K).
  await context.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" }),
  );
  const page = await context.newPage();

  await page.goto(`${base}/login`);
  await page.click(`[data-persona="${persona}"]`);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 60000 });

  const files = await captureAll({
    views: VIEWS,
    destination: (view) => join(OUT_DIR, `showcase-${view.name}.webp`),
    render: async (view) => {
      await page.goto(`${base}${view.path}`);
      await page.waitForLoadState("networkidle");
      // Only things that are not product: the framework's development badge.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.waitForSelector(view.ready, { timeout: 30000 });
      // A frame that still shows demo chrome, or nobody signed in, is not marketing material.
      const chrome = await page.evaluate(() => ({
        demo: !!document.querySelector('aside[aria-label="Demo notice"]'),
        user: !!document.querySelector("nav[aria-label='Main'] button[aria-haspopup='menu']"),
        feedback: [...document.querySelectorAll("aside button, nav button")].some(
          (button) => button.textContent?.trim() === "Feedback",
        ),
      }));
      if (chrome.demo || !chrome.user || !chrome.feedback) {
        throw new Error(
          `${view.name}: expected a signed-in user's app (demo banner: ${chrome.demo}, user menu: ${chrome.user}, Feedback: ${chrome.feedback}; start the server with FEEDBACK_GITHUB_APP_ID and FEEDBACK_GITHUB_APP_PRIVATE_KEY set, placeholders are fine)`,
        );
      }
      if (view.top) {
        await page.evaluate(
          ({ selector, margin }) => {
            const card = document.querySelector(selector)?.closest(".rounded-card");
            if (!card) throw new Error(`no card around ${selector}`);
            window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - margin);
          },
          { selector: view.top, margin: SCROLL_MARGIN },
        );
      }
      if (view.inView) {
        const box = await page.locator(view.inView).boundingBox();
        if (!box || box.y < 0 || box.y + box.height > VIEWPORT.height) {
          throw new Error(`${view.name}: ${view.inView} is not wholly in the frame`);
        }
      }
      await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4);
      await page.waitForTimeout(view.settleMs);
      // No focus ring from a page's autofocus (the Tracker search): a resting page, after it settled.
      await page.evaluate(
        () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
      );
      await page.waitForTimeout(200);
      const png = await page.screenshot({ type: "png" });
      if (shotDir) await sharp(png).toFile(join(shotDir, `${view.name}.png`));
      return sharp(png).webp({ quality: WEBP_QUALITY, effort: 6 }).toBuffer();
    },
  });
  for (const file of files) console.log(`${file.path}: ${(file.data.length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
}
