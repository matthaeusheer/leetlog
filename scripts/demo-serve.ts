/**
 * `pnpm demo:serve [--port 3000] [--host 127.0.0.1] [--no-build]`: builds the app for production
 * and serves it locally with the test persona buttons, for reviewing without `next dev`
 * (docs/specs/initial-load.md). Refuses anything but the local Supabase stack.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { DEMO_DIST_DIR, demoEnv, demoOptions, demoRefusals, KEEP_ALIVE_MS } from "./lib/demo-serve";

const root = join(import.meta.dirname, "..");
const file = (name: string) => {
  const path = join(root, name);
  return existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
};

const options = demoOptions(process.argv.slice(2));
const env = demoEnv(
  process.env,
  file(".env.development.local"),
  file(".env.local"),
) as NodeJS.ProcessEnv;

const refusals = demoRefusals(env);
if (refusals.length > 0) {
  for (const refusal of refusals) console.error(`demo:serve refused: ${refusal}`);
  process.exit(1);
}

const next = join(root, "node_modules", "next", "dist", "bin", "next");
if (options.build || !existsSync(join(root, DEMO_DIST_DIR, "BUILD_ID"))) {
  // The build points next-env.d.ts at its own output; put it back for `next dev` and `tsc`.
  const typesFile = join(root, "next-env.d.ts");
  const types = existsSync(typesFile) ? readFileSync(typesFile) : null;
  const built = spawnSync(process.execPath, [next, "build"], { cwd: root, env, stdio: "inherit" });
  if (types) writeFileSync(typesFile, types);
  else rmSync(typesFile, { force: true });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

const server = spawn(
  process.execPath,
  [next, "start", "-p", options.port, "-H", options.host, "--keepAliveTimeout", `${KEEP_ALIVE_MS}`],
  { cwd: root, env, stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => server.kill(signal));
}
server.on("exit", (code) => process.exit(code ?? 0));
