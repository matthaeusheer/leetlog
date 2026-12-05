/**
 * `pnpm fonts:subset`: regenerates the preloaded Geist subsets in src/app/_fonts from the
 * `geist` package's variable fonts, cut to LATIN_RANGE. Keeps the weight axis and all layout
 * features. Needs `uv` (runs fonttools' pyftsubset via `uvx`). Commit the output.
 */
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import { LATIN_RANGE } from "../src/app/_fonts/ranges";

const root = join(import.meta.dirname, "..");
const geist = join(root, "node_modules/geist/dist/fonts");
const out = join(root, "src/app/_fonts");

const FACES = [
  { from: "geist-sans/Geist-Variable.ttf", to: "geist-sans-latin.woff2" },
  { from: "geist-mono/GeistMono-Variable.ttf", to: "geist-mono-latin.woff2" },
];

for (const face of FACES) {
  const target = join(out, face.to);
  execFileSync(
    "uvx",
    [
      "--from",
      "fonttools",
      "--with",
      "brotli",
      "pyftsubset",
      join(geist, face.from),
      `--unicodes=${LATIN_RANGE.replaceAll(" ", "")}`,
      "--layout-features=*",
      "--flavor=woff2",
      `--output-file=${target}`,
    ],
    { stdio: "inherit" },
  );
  console.log(`${face.to}: ${(statSync(target).size / 1024).toFixed(1)} KB`);
}
