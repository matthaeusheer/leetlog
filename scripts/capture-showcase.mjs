// Re-captures the landing "See it in action" screenshots (docs/design.md, "Landing showcase").
//
//   node scripts/capture-showcase.mjs <baseUrl> [--persona lulu@leetlog.test] [--shots <dir>] [--allow-demo-port]
//
// The URL is required and must be 127.0.0.1 or localhost; port 3000 (the demo server) is refused
// unless --allow-demo-port is given. Signs in as a seeded test persona (default Lulu: 47 Problems,
// 11 Patterns, 12 Templates, a Redo row, a full display name; richer than Peter, whose Redo is
// empty) through the login page's dev login, so the shots show the real app chrome of a signed-in
// user: no demo banner, the user menu with the display name, every card. That needs a server built
// or started with NEXT_PUBLIC_DEV_LOGIN=true against the local Supabase stack (`pnpm demo:serve`, or
// `next dev` with ALLOWED_EMAILS empty) and the persona seed applied. Both views are rendered and
// checked first and only then written, all or nothing, into public/landing/ of this repo (found from
// this file, not from the current directory). Uses `playwright` or `playwright-core` and a Chromium
// (set PLAYWRIGHT_MODULE_DIR to a node_modules folder that holds one) and `sharp` (shipped with Next.js).
//
// Writes public/landing/showcase-<view>.webp: dark theme, a 1440x1180 viewport at deviceScaleFactor
// 1.5 (2160x1770): tall enough for the whole Dashboard. Only the framework's dev badge is hidden.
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

const VIEWPORT = { width: 1440, height: 1180 };
const SCALE = 1.5;
const OUT_DIR = join(root, "public/landing");
const WEBP_QUALITY = 80;

const VIEWS = [
  // The chart and the heatmap are client islands: wait for them, not for a timer.
  { name: "dashboard", path: "/", ready: 'svg[role="group"] rect[role="img"]', settleMs: 1500 },
  { name: "graph", path: "/graph", ready: "canvas", settleMs: 1500 },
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
      }));
      if (chrome.demo || !chrome.user) {
        throw new Error(
          `${view.name}: expected a signed-in user's app (demo banner: ${chrome.demo}, user menu: ${chrome.user})`,
        );
      }
      await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4);
      await page.waitForTimeout(view.settleMs);
      const png = await page.screenshot({ type: "png" });
      if (shotDir) await sharp(png).toFile(join(shotDir, `${view.name}.png`));
      return sharp(png).webp({ quality: WEBP_QUALITY, effort: 6 }).toBuffer();
    },
  });
  for (const file of files) console.log(`${file.path}: ${(file.data.length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
}
