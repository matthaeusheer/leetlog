/**
 * Regenerates the Library content migration from content/library/*.md.
 *
 *   pnpm library:generate                 rewrites the latest release (while it is unmerged)
 *   pnpm library:generate --new <stamp>   adds a new release supabase/migrations/<stamp>_library_content.sql
 *                                         (<stamp>: a migration timestamp later than all existing ones)
 *
 * Once a release is merged and applied it is frozen: later content changes always use --new.
 * See docs/library-curation.md.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  FIRST_RELEASE,
  loadLibrary,
  loadReleases,
  MIGRATIONS_DIR,
  RELEASE_SUFFIX,
  renderRelease,
} from "./lib/library";

const args = process.argv.slice(2);
const index = args.indexOf("--new");
const stamp = index >= 0 ? args[index + 1] : null;
if (index >= 0 && !/^\d{14}$/.test(stamp ?? "")) {
  console.error("--new needs a 14-digit migration timestamp, e.g. 20270105000000");
  process.exit(1);
}
const releases = loadReleases();
const latest = releases.at(-1)?.name.replace(RELEASE_SUFFIX, "") ?? FIRST_RELEASE;
if (stamp && stamp <= latest) {
  console.error(`--new ${stamp} must be later than the latest release (${latest})`);
  process.exit(1);
}
const name = `${stamp ?? latest}${RELEASE_SUFFIX}`;
writeFileSync(join(MIGRATIONS_DIR, name), renderRelease(loadLibrary().map((file) => file.source)));
console.log(`Generated supabase/migrations/${name}`);
