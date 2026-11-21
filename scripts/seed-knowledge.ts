/**
 * Seeds the Appendix A templates and Appendix B patterns (with their links)
 * using the same parsers and importer as the in-app "Paste Markdown" import.
 *
 *   pnpm seed:knowledge [--user you@example.com]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { importKnowledge } from "../src/lib/knowledge/import";
import { parsePatterns } from "../src/lib/knowledge/parse-patterns";
import { parseTemplates } from "../src/lib/knowledge/parse-templates";
import { adminClient, describeTarget, resolveUser } from "./lib";

const dir = join(import.meta.dirname, "../supabase/seed-content");
const supabase = adminClient();
const user = await resolveUser(supabase);
console.log(`Seeding knowledge for ${user.email} (${describeTarget()})…`);

const summary = await importKnowledge(
  supabase,
  {
    templates: parseTemplates(readFileSync(join(dir, "templates.md"), "utf8")),
    patterns: parsePatterns(readFileSync(join(dir, "patterns.md"), "utf8")),
  },
  user.id,
);
console.log(
  `Templates ${summary.templates} · code examples ${summary.codeExamples} · patterns ${summary.patterns} · ` +
    `problems created ${summary.problemsCreated} · topics created ${summary.topicsCreated} · links ${summary.links}`,
);
