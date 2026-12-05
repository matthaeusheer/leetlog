/**
 * Builds extension/src/data/problem-table.json, the Extension's problem table, from NeetCode's
 * catalog: the problem objects in the app bundle (`main.<hash>.js`) of a NeetCode problem page.
 *
 *   pnpm ext:problems
 *
 * The bundle is read as text and parsed with regular expressions (extension/src/problem-table/
 * parse.ts); nothing in it is executed.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseNeetcodeBundle } from "../extension/src/problem-table/parse";

const ORIGIN = "https://neetcode.io";

async function text(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

const page = await text(`${ORIGIN}/problems/two-integer-sum/question`);
const script = /(?:src=")?\/?(main[.-][a-zA-Z0-9]+\.js)/.exec(page)?.[1];
if (!script) throw new Error("No main.<hash>.js on NeetCode's problem page.");

const table = parseNeetcodeBundle(await text(`${ORIGIN}/${script}`));
if (table.rows.length < 1000) throw new Error(`Only ${table.rows.length} problems found.`);

const out = join(import.meta.dirname, "../extension/src/data/problem-table.json");
writeFileSync(out, `${JSON.stringify(table)}\n`);
console.log(`Wrote ${table.rows.length} problems (${table.topics.length} Topics) to ${out}.`);
