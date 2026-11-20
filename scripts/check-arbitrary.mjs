// Design-system guard: no arbitrary Tailwind *values* (e.g. `p-[13px]`, `text-[#fff]`)
// outside src/styles/tokens.css. Arbitrary *variants* (`data-[state=open]:`) are fine.
// See docs/design.md.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const pattern = /(?<![\w&[-])-?[a-z][\w-]*-\[[^\]\s"'`]+\](?![\w:\]])/g;
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(tsx?|jsx?)$/.test(name) && !name.endsWith("database.types.ts")) {
      readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, index) => {
          for (const match of line.matchAll(pattern))
            hits.push(`${path}:${index + 1}  ${match[0]}`);
        });
    }
  }
}

walk("src");
if (hits.length) {
  console.error("Arbitrary Tailwind values are not allowed (use tokens):");
  console.error(hits.join("\n"));
  process.exit(1);
}
console.log("No arbitrary Tailwind values.");
