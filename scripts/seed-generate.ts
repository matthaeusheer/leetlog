/**
 * Regenerates the generated blocks of supabase/demo-seed.sql (the demo) and
 * supabase/seed.sql (the test personas) from the profiles in scripts/lib/seed.
 * Deterministic: running it twice changes nothing. A unit test fails when the
 * committed files differ from this output.
 *
 *   pnpm seed:generate
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  buildDemoSeed,
  buildPersonaSeed,
  DEMO_SEED_PATH,
  PERSONA_SEED_PATH,
} from "./lib/seed/files";

const root = new URL("../", import.meta.url);
for (const [path, build] of [
  [DEMO_SEED_PATH, buildDemoSeed],
  [PERSONA_SEED_PATH, buildPersonaSeed],
] as const) {
  const file = new URL(path, root);
  const next = build(readFileSync(file, "utf8"));
  writeFileSync(file, next);
  console.log(`Generated ${path}`);
}
