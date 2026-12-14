/**
 * Bundles the Assessment worker into ops/assessment/dist/: worker.mjs (pg, zod and the
 * catalogs inlined) and prompt.md next to it. install.sh copies the folder to /opt.
 *
 *   pnpm assessment:build
 */
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";

const here = import.meta.dirname;
const root = join(here, "..", "..");
const dist = join(here, "dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [join(here, "worker.ts")],
  outfile: join(dist, "worker.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  minify: true,
  legalComments: "none",
  alias: { "@": join(root, "src") },
  // pg's optional native binding is never used.
  external: ["pg-native"],
  // pg is CommonJS and requires Node's built-ins; give the ESM bundle a require().
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  logLevel: "warning",
});
copyFileSync(join(here, "prompt.md"), join(dist, "prompt.md"));
console.log(`Built ${join(dist, "worker.mjs")}`);
