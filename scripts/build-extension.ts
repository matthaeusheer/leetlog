/**
 * Builds the Extension (leetlog.dev) into extension/dist/ (load it unpacked) and
 * extension/leetlog-extension.zip, copied to public/extension/ for Settings' download.
 * `pnpm build` runs it first, so every deployment serves a zip built for itself.
 *
 *   pnpm ext:build                                     # this deployment (`buildOrigin`), else https://leetlog.dev
 *   LEETLOG_URL=http://localhost:3000 pnpm ext:build   # or any other LeetLog
 *
 * esbuild bundles the scripts (with `@/` → src/, so LeetLog's own UI primitives), Tailwind
 * compiles the panel's CSS with LeetLog's tokens, and the Geist fonts are copied in.
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { build } from "esbuild";
import { buildOrigin, manifest } from "../extension/manifest";
import { zip } from "../extension/zip";
import { EXTENSION_DOWNLOAD_PATH } from "../src/lib/extension-download";

const root = join(import.meta.dirname, "..");
const extension = join(root, "extension");
const dist = join(extension, "dist");
// The env files `next build` reads, in its order (the process environment wins), so the zip
// talks to the site that build makes.
for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
  if (existsSync(join(root, file))) process.loadEnvFile(join(root, file));
}
const origin = buildOrigin();
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  version: string;
};

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, "fonts"), { recursive: true });

const shared = {
  bundle: true,
  minify: true,
  target: "chrome120",
  jsx: "automatic",
  alias: { "@": join(root, "src") },
  define: {
    "process.env.NODE_ENV": '"production"',
    __LEETLOG_URL__: JSON.stringify(origin),
  },
  logLevel: "warning",
} as const;

await build({
  ...shared,
  entryPoints: { background: join(extension, "src/background.ts") },
  format: "esm",
  outdir: dist,
});
await build({
  ...shared,
  entryPoints: {
    panel: join(extension, "src/panel/main.tsx"),
    // Content scripts: the page-world detector and the isolated in-page panel side.
    detector: join(extension, "src/detector/main.ts"),
    content: join(extension, "src/page/content.ts"),
    // On LeetLog's origin: the Import page's bridge.
    "import-bridge": join(extension, "src/import/bridge-content.ts"),
  },
  format: "iife",
  outdir: dist,
});

const tailwind = spawnSync(
  join(root, "node_modules/.bin/tailwindcss"),
  ["-i", join(extension, "src/panel/panel.css"), "-o", join(dist, "panel.css"), "--minify"],
  { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
);
if (tailwind.status !== 0) throw new Error("Tailwind failed.");

const fonts = join(root, "node_modules/geist/dist/fonts");
cpSync(join(fonts, "geist-sans/Geist-Variable.woff2"), join(dist, "fonts/Geist-Variable.woff2"));
cpSync(
  join(fonts, "geist-mono/GeistMono-Variable.woff2"),
  join(dist, "fonts/GeistMono-Variable.woff2"),
);
cpSync(join(extension, "icons"), join(dist, "icons"), { recursive: true });
cpSync(join(extension, "src/panel/panel.html"), join(dist, "panel.html"));
writeFileSync(
  join(dist, "manifest.json"),
  `${JSON.stringify(manifest({ leetlogUrl: origin, version }), null, 2)}\n`,
);

function files(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });
}
const archive = join(extension, "leetlog-extension.zip");
writeFileSync(
  archive,
  zip(files(dist).map((path) => ({ name: relative(dist, path), data: readFileSync(path) }))),
);
// Served as a static file at EXTENSION_DOWNLOAD_PATH (git-ignored).
const download = join(root, "public", EXTENSION_DOWNLOAD_PATH);
mkdirSync(dirname(download), { recursive: true });
cpSync(archive, download);
console.log(
  `Built the Extension for ${origin}: ${relative(root, dist)}/, ${relative(root, archive)} and ${relative(root, download)}`,
);
