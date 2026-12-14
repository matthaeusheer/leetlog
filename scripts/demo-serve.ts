/**
 * `pnpm demo:serve [--port 3000] [--host 127.0.0.1] [--no-build]`: builds the app for production
 * and serves it locally with the test persona buttons, for reviewing without `next dev`
 * (docs/specs/initial-load.md). Refuses anything but the local Supabase stack.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import {
  DEMO_DIST_DIR,
  demoEnv,
  demoOptions,
  demoRefusals,
  ENV_FILES,
  KEEP_ALIVE_MS,
  tailnetSupabaseUrl,
} from "./lib/demo-serve";

const root = join(import.meta.dirname, "..");
const readEnvFile = (name: string) => {
  const path = join(root, name);
  return existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
};

const options = demoOptions(process.argv.slice(2));
const env = demoEnv(process.env, ...ENV_FILES.map(readEnvFile)) as NodeJS.ProcessEnv;

const refusals = demoRefusals(env);
if (refusals.length > 0) {
  for (const refusal of refusals) console.error(`demo:serve refused: ${refusal}`);
  process.exit(1);
}
if (options.tailnet && env.NEXT_PUBLIC_SUPABASE_URL) {
  env.NEXT_PUBLIC_SUPABASE_URL = tailnetSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL, options.tailnet);
}

// `next build` points next-env.d.ts at its own output; it is put back whatever happens
// (success, failure, Ctrl-C), so `next dev` and `tsc` keep working.
const typesFile = join(root, "next-env.d.ts");
const types = existsSync(typesFile) ? readFileSync(typesFile) : null;
let typesDirty = false;
function restoreTypes() {
  if (!typesDirty) return;
  typesDirty = false;
  if (types) writeFileSync(typesFile, types);
  else rmSync(typesFile, { force: true });
}

let child: ChildProcess | null = null;
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => {
    stopping = true;
    restoreTypes();
    // `next build` carries on after SIGINT, so it gets SIGTERM; its exit ends this process.
    if (child) child.kill("SIGTERM");
    else process.exit(130);
  });
}

function run(args: string[]): Promise<number> {
  return new Promise((resolve) => {
    child = spawn(process.execPath, args, { cwd: root, env, stdio: "inherit" });
    child.on("exit", (code, signal) => {
      child = null;
      resolve(code ?? (signal ? 130 : 1));
    });
  });
}

const next = join(root, "node_modules", "next", "dist", "bin", "next");
if (options.build || !existsSync(join(root, DEMO_DIST_DIR, "BUILD_ID"))) {
  typesDirty = true;
  const status = await run([next, "build"]).finally(restoreTypes);
  if (stopping) process.exit(130);
  if (status !== 0) process.exit(status);
}

if (stopping) process.exit(130);
process.exit(
  await run([
    next,
    "start",
    "-p",
    options.port,
    "-H",
    options.host,
    "--keepAliveTimeout",
    `${KEEP_ALIVE_MS}`,
  ]),
);
