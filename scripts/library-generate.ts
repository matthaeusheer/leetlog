/**
 * Regenerates the Library content migration from content/library/*.md.
 *
 *   pnpm library:generate                 adds the first release, or reports that nothing changed
 *   pnpm library:generate --new <stamp>   adds a release supabase/migrations/<stamp>_library_content.sql
 *                                         (<stamp>: a 14-digit migration timestamp later than all existing ones)
 *
 * Every release is written to content/library/releases.lock with its hash and is frozen from then
 * on: this script refuses to rewrite a locked one. To redo a release that was never merged, delete
 * its file and its line in the lock first (visible in review). See docs/library-curation.md.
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
import { LOCK_PATH, loadLock, renderLock, sha256 } from "./lib/library-lock";

const args = process.argv.slice(2);
const index = args.indexOf("--new");
const stamp = index >= 0 ? args[index + 1] : null;
if (index >= 0 && !/^\d{14}$/.test(stamp ?? "")) {
  console.error("--new needs a 14-digit migration timestamp, e.g. 20270105000000");
  process.exit(1);
}
const releases = loadReleases();
const lock = loadLock();
const latest = releases.at(-1)?.name.replace(RELEASE_SUFFIX, "") ?? null;
const text = renderRelease(loadLibrary().map((file) => file.source));

if (latest && releases.at(-1)?.text === text) {
  const current = `${latest}${RELEASE_SUFFIX}`;
  if (!lock[current]) writeFileSync(LOCK_PATH, renderLock({ ...lock, [current]: sha256(text) }));
  console.log(
    `Nothing to do: ${current} already matches the Markdown${lock[current] ? "" : " (now locked)"}.`,
  );
  process.exit(0);
}
const target = stamp ?? latest ?? FIRST_RELEASE;
if (stamp && latest && stamp <= latest) {
  console.error(`--new ${stamp} must be later than the latest release (${latest})`);
  process.exit(1);
}
const name = `${target}${RELEASE_SUFFIX}`;
if (lock[name]) {
  console.error(
    `${name} is locked: it may already be applied. The content changed, so add a new release:\n` +
      "  pnpm library:generate --new <14-digit timestamp>",
  );
  process.exit(1);
}
writeFileSync(join(MIGRATIONS_DIR, name), text);
writeFileSync(LOCK_PATH, renderLock({ ...lock, [name]: sha256(text) }));
console.log(`Generated supabase/migrations/${name} and locked it.`);
