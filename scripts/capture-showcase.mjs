// Re-captures the landing "See it in action" screenshots (docs/design.md, "Landing showcase").
//
//   node scripts/capture-showcase.mjs [baseUrl] [--shots <dir>]
//
// Needs a running dev or production server with DEMO_ENABLED=true and the demo seed applied
// (`pnpm seed:demo`), so the shots show the realistic Demo data. Uses the `playwright` package
// and a Chromium (`npx playwright install chromium`; set PLAYWRIGHT_MODULE_DIR to a node_modules
// folder that holds playwright to use another install) and `sharp` (shipped with Next.js).
//
// Writes public/landing/showcase-<view>.webp: dark theme, 1280x800 viewport at deviceScaleFactor 2
// (2560x1600). The demo banner and the mascot are hidden so the frame is clean. If you change the
// viewport, update `SHOWCASE_VIEWS` in src/features/landing/showcase-data.ts to match.

import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const args = process.argv.slice(2);
const shotsAt = args.indexOf("--shots");
const shotDir = shotsAt === -1 ? null : args[shotsAt + 1];
const base =
  args.find((arg, i) => !arg.startsWith("--") && i !== shotsAt + 1) ?? "http://localhost:3000";

const VIEWPORT = { width: 1280, height: 800 };
const SCALE = 2;
const OUT_DIR = "public/landing";
const WEBP_QUALITY = 80;

const VIEWS = [
  { name: "dashboard", path: "/", settleMs: 1500 },
  // The graph is a force layout that keeps moving for a few seconds.
  { name: "graph", path: "/graph", settleMs: 9000 },
];

const require = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd()}/`);
const { chromium } = require("playwright");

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
const page = await context.newPage();
await page.goto(`${base}/demo`);
await page.waitForLoadState("networkidle");
// Keep the sidebar's theme toggle out of it: the app follows the OS scheme (dark).

for (const view of VIEWS) {
  await page.goto(`${base}${view.path}`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    // Hide the demo banner (and give its height back to the layout) and the mascot.
    const banner = document.querySelector('aside[aria-label="Demo notice"]');
    banner?.parentElement?.style.setProperty("--demo-banner-h", "0px");
    banner?.style.setProperty("display", "none");
    const cat = document.querySelector('[aria-label^="A cute cat"]');
    cat?.style.setProperty("display", "none");
  });
  await page.mouse.move(VIEWPORT.width - 4, VIEWPORT.height - 4);
  await page.waitForTimeout(view.settleMs);
  const png = await page.screenshot({ type: "png" });
  if (shotDir) await sharp(png).toFile(join(shotDir, `${view.name}.png`));
  const file = join(OUT_DIR, `showcase-${view.name}.webp`);
  const info = await sharp(png).webp({ quality: WEBP_QUALITY, effort: 6 }).toFile(file);
  console.log(`${file}: ${info.width}x${info.height}, ${(info.size / 1024).toFixed(0)} KB`);
}

await browser.close();
