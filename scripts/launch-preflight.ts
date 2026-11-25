/**
 * Launch preflight: checks the production env (names only, never values) and optionally smoke-tests
 * a deployed site over plain HTTP. See docs/runbook-launch.md.
 *
 *   pnpm preflight --env-file .env.production.local
 *   pnpm preflight --env-file .env.production.local --url https://leetlog.dev --demo off
 *   pnpm preflight --target test --url https://test.leetlog.dev
 *
 * With --url and no --env-file only the deployed site is checked (the deploy pipeline has no
 * production variables). VERCEL_AUTOMATION_BYPASS_SECRET, when set, is sent with every request
 * to the site (Vercel Authentication protects the Test environment).
 *
 * Exit code 1 if any check fails, 2 on bad arguments.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, parseEnv } from "node:util";
import {
  checkEnv,
  checkRemote,
  checkTestimonials,
  type Result,
  type Target,
} from "./lib/preflight";

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function parse() {
  try {
    return parseArgs({
      options: {
        "env-file": { type: "string" },
        target: { type: "string", default: "production" },
        url: { type: "string" },
        demo: { type: "string" },
        repo: { type: "string", default: process.cwd() },
      },
    }).values;
  } catch (e) {
    return fail(`Bad arguments: ${e instanceof Error ? e.message : String(e)}`);
  }
}

const values = parse();

const target = values.target;
if (target !== "production" && target !== "test") fail("--target must be production or test");
if (values.demo !== undefined && values.demo !== "on" && values.demo !== "off") {
  fail("--demo must be on or off");
}
if (values.url && !/^https?:\/\/[^/]+/.test(values.url))
  fail("--url must start with http:// or https://");

// With --env-file, check exactly that file: variables already set in the shell must not leak in.
let env: Record<string, string | undefined> = process.env;
if (values["env-file"]) {
  try {
    env = parseEnv(readFileSync(values["env-file"], "utf8"));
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

const urlOnly = Boolean(values.url) && !values["env-file"];
const results: Result[] = urlOnly
  ? []
  : [...checkEnv(env, target as Target), ...checkTestimonials(testimonials)];
if (values.url) {
  results.push(
    ...(await checkRemote(values.url, {
      fetch,
      demo: values.demo as "on" | "off" | undefined,
      bypassSecret: process.env.VERCEL_AUTOMATION_BYPASS_SECRET || undefined,
      // A *.vercel.app host has no www twin.
      wwwRedirect: target === "production" && !new URL(values.url).hostname.endsWith(".vercel.app"),
      envRibbon: target === "test" ? "on" : "off",
    })),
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
