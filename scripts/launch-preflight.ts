/**
 * Launch preflight: checks the production env (names only, never values) and optionally smoke-tests
 * a deployed site over plain HTTP. See docs/runbook-launch.md.
 *
 *   pnpm preflight --env-file .env.production.local
 *   pnpm preflight --env-file .env.production.local --url https://leetlog.io --demo off
 *   pnpm preflight --target staging --url https://staging.leetlog.io
 *
 * Exit code 1 if any check fails, 2 on bad arguments.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  checkEnv,
  checkRemote,
  checkTestimonials,
  type Result,
  type Target,
} from "./lib/preflight";

const { values } = parseArgs({
  options: {
    "env-file": { type: "string" },
    target: { type: "string", default: "production" },
    url: { type: "string" },
    demo: { type: "string" },
    repo: { type: "string", default: process.cwd() },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

const target = values.target;
if (target !== "production" && target !== "staging") fail("--target must be production or staging");
if (values.demo !== undefined && values.demo !== "on" && values.demo !== "off") {
  fail("--demo must be on or off");
}
if (values["env-file"]) {
  try {
    process.loadEnvFile(values["env-file"]);
  } catch {
    fail(`Cannot read env file ${values["env-file"]}`);
  }
}

let testimonials: string | null = null;
try {
  testimonials = readFileSync(
    join(values.repo, "src/features/landing/testimonials-data.ts"),
    "utf8",
  );
} catch {
  testimonials = null;
}

const results: Result[] = [
  ...checkEnv(process.env, target as Target),
  ...checkTestimonials(testimonials),
];
if (values.url) {
  results.push(
    ...(await checkRemote(values.url, { fetch, demo: values.demo as "on" | "off" | undefined })),
  );
}

const label = { pass: "PASS", warn: "WARN", fail: "FAIL" } as const;
for (const r of results) console.log(`${label[r.level]}  ${r.message}`);
const count = (l: Result["level"]) => results.filter((r) => r.level === l).length;
console.log(
  `\n${count("pass")} passed, ${count("warn")} warnings, ${count("fail")} failed (target: ${target})`,
);
if (!values.url)
  console.log("Tip: add --url https://<your-domain> to smoke-test the deployed site.");
process.exit(count("fail") > 0 ? 1 : 0);
