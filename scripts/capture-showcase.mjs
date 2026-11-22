// Re-captures the landing "See it in action" screenshots (docs/design.md, "Landing showcase").
//
//   node scripts/capture-showcase.mjs [baseUrl] [--persona lulu@leetlog.test] [--shots <dir>]
//
// Signs in as a seeded test persona (default Lulu: 47 Problems, 11 Patterns, 12 Templates, a Redo row, a full display name) through the login
// page's dev sign-in, so the shots show the real app chrome of a signed-in user: no demo banner,
// the user menu with the display name, and every card. That needs a server built or started with
// NEXT_PUBLIC_DEV_LOGIN=true against the local Supabase stack (`pnpm demo:serve` or `next dev`
// with ALLOWED_EMAILS empty) and the persona seed applied. The script refuses to write anything if
// it still sees the demo banner or no user menu. Uses the `playwright` package and a Chromium
// (`npx playwright install chromium`; set PLAYWRIGHT_MODULE_DIR to a node_modules folder that holds
// playwright to use another install) and `sharp` (shipped with Next.js).
//
// Writes public/landing/showcase-<view>.webp: dark theme, a 1440x1180 viewport at deviceScaleFactor
// 1.5 (2160x1770): tall enough for the whole Dashboard, chart included. Only the framework's dev
// badge is hidden. If you change the viewport, update `SHOWCASE_VIEWS` in
// src/features/landing/showcase-data.ts to match. The Graph layout is deterministic (seeded start,
// a fixed number of ticks), so re-captures of the same data are identical.

import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => {
  const at = args.indexOf(name);
  return at === -1 ? null : args[at + 1];
};
const shotDir = flag("--shots");
const persona = flag("--persona") ?? "lulu@leetlog.test";
const flagValues = new Set(
  ["--shots", "--persona"]
    .map((name) => args.indexOf(name))
    .filter((at) => at !== -1)
    .map((at) => at + 1),
);
const base =
  args.find((arg, i) => !arg.startsWith("--") && !flagValues.has(i)) ?? "http://localhost:3000";

const VIEWPORT = { width: 1440, height: 1180 };
const SCALE = 1.5;
const OUT_DIR = "public/landing";
const WEBP_QUALITY = 80;

const VIEWS = [
  // The chart and the heatmap are client islands: wait for them, not for a timer.
  { name: "dashboard", path: "/", ready: 'svg[role="group"] rect[role="img"]', settleMs: 1500 },
  { name: "graph", path: "/graph", ready: "canvas", settleMs: 1500 },
];

const require = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd()}/`);
function loadChromium() {
  try {
    return require("playwright").chromium;
  } catch {
    return require("playwright-core").chromium;
  }
}
const chromium = loadChromium();

function loadSharp() {
  try {
    return require("sharp");
  } catch {
    const store = join(process.cwd(), "node_modules/.pnpm");
    const dir = readdirSync(store).find((entry) => entry.startsWith("sharp@"));
    if (!dir) throw new Error("sharp not found; run `pnpm install` first");
    return createRequire(`${store}/${dir}/node_modules/`)("sharp");
  }
}
const sharp = loadSharp();

mkdirSync(OUT_DIR, { recursive: true });
if (shotDir) mkdirSync(shotDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: SCALE,
  colorScheme: "dark",
  reducedMotion: "reduce",
});
// The app's own theme switch (localStorage, see src/components/shell/theme.tsx).
await context.addInitScript(() => localStorage.setItem("leetlog-theme", "dark"));
const page = await context.newPage();
// Only things that are not product: the framework's development badge.
const hideDevBadge = () =>
  page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

await page.goto(`${base}/login`);
await page.click(`[data-persona="${persona}"]`);
await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 60000 });

for (const view of VIEWS) {
  await page.goto(`${base}${view.path}`);
  await page.waitForLoadState("networkidle");
  await hideDevBadge();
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
  const file = join(OUT_DIR, `showcase-${view.name}.webp`);
  const info = await sharp(png).webp({ quality: WEBP_QUALITY, effort: 6 }).toFile(file);
  console.log(`${file}: ${info.width}x${info.height}, ${(info.size / 1024).toFixed(0)} KB`);
}

await browser.close();
