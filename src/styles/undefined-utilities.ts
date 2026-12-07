import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { compile } from "tailwindcss";

/**
 * tokens.css resets whole Tailwind namespaces (`--spacing-*`, `--container-*`, `--radius-*`,
 * `--text-*`, ...). A class that only exists in Tailwind's default theme (`py-24`, `max-w-md`,
 * `gap-0.5`) then generates no CSS and fails silently. This finds them: a class in the source is
 * reported when it is a utility under the default theme but produces nothing under ours.
 */

const require = createRequire(import.meta.url);

export async function compiler(css: string) {
  return compile(css, {
    base: process.cwd(),
    loadStylesheet: async (id, base) => {
      const path = id === "tailwindcss" ? require.resolve("tailwindcss/index.css") : join(base, id);
      return { path, base, content: readFileSync(path, "utf8") };
    },
  });
}

/** Every whitespace separated word inside a string, template or CSS `@apply` in `src`. */
export function candidatesIn(dir: string): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (current: string) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (
        /\.(tsx?|css)$/.test(name) &&
        !name.endsWith(".test.ts") &&
        name !== "undefined-utilities.ts"
      ) {
        const text = readFileSync(path, "utf8");
        for (const [, , body] of text.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
          for (const word of body.split(/\s+/)) {
            if (/^[!a-z@-][\w:/.%[\]=&>*#,()!-]*$/.test(word) && !found.has(word))
              found.set(word, path);
          }
        }
      }
    }
  };
  walk(dir);
  return found;
}

/** Classes (and one file each) that Tailwind's default theme knows and `tokens.css` removed. */
export async function undefinedUtilities(dir = "src"): Promise<[string, string][]> {
  const ours = await compiler('@import "tailwindcss";\n@import "./src/styles/tokens.css";');
  const stock = await compiler('@import "tailwindcss";');
  // `build` is cumulative: a candidate counts when it changes the output so far.
  let lastOurs = ours.build([]);
  let lastStock = stock.build([]);
  const offenders: [string, string][] = [];
  for (const [candidate, file] of candidatesIn(dir)) {
    const stockOut = stock.build([candidate]);
    const isUtility = stockOut !== lastStock;
    lastStock = stockOut;
    const oursOut = ours.build([candidate]);
    const known = oursOut !== lastOurs;
    lastOurs = oursOut;
    if (isUtility && !known) offenders.push([candidate, file]);
  }
  return offenders;
}
