// The parts of scripts/capture-showcase.mjs that do not need a browser, so they can be tested:
// which server it may talk to, and writing the images all-or-nothing.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);
/** The human's own demo server; never a target by accident. */
const DEMO_PORT = "3000";

/**
 * `<baseUrl> [--persona <email>] [--shots <dir>] [--allow-demo-port]`. The URL is required, must be
 * this machine, and port 3000 needs the explicit flag.
 */
export function parseArgs(argv) {
  const options = {
    persona: "peter@leetlog.test",
    shotDir: null,
    allowDemoPort: false,
    base: null,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--persona" || arg === "--shots") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${arg} needs a value`);
      if (arg === "--persona") options.persona = value;
      else options.shotDir = value;
    } else if (arg === "--allow-demo-port") options.allowDemoPort = true;
    else if (arg.startsWith("--")) throw new Error(`unknown option ${arg}`);
    else positional.push(arg);
  }
  if (positional.length !== 1) {
    throw new Error("give exactly one base URL, e.g. http://127.0.0.1:3411 (there is no default)");
  }
  let url;
  try {
    url = new URL(positional[0]);
  } catch {
    throw new Error(`not a URL: ${positional[0]}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("http(s) URLs only");
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(`refusing ${url.hostname}: only 127.0.0.1 or localhost`);
  }
  if (url.port === DEMO_PORT && !options.allowDemoPort) {
    throw new Error("refusing port 3000 (the demo server); pass --allow-demo-port to mean it");
  }
  options.base = url.origin;
  return options;
}

/**
 * Writes every file or none: all temp files first, then the renames; if anything fails, the files
 * already replaced are put back and the temp files removed.
 * @param {{ path: string, data: Buffer }[]} files
 */
export function writeAllOrNothing(files) {
  const temps = files.map((file) => `${file.path}.tmp-${process.pid}`);
  const before = new Map();
  const replaced = [];
  try {
    for (const [i, file] of files.entries()) writeFileSync(temps[i], file.data);
    for (const file of files)
      before.set(file.path, existsSync(file.path) ? readFileSync(file.path) : null);
    files.forEach((file, i) => {
      renameSync(temps[i], file.path);
      replaced.push(file.path);
    });
  } catch (error) {
    for (const path of replaced) {
      const old = before.get(path);
      if (old) writeFileSync(path, old);
      else rmSync(path, { force: true });
    }
    for (const temp of temps) rmSync(temp, { force: true });
    throw error;
  }
}

/**
 * Renders every view first (any failure throws before anything is written), then writes them all.
 * @template {{ name: string }} V
 * @param {{ views: V[], render: (view: V) => Promise<Buffer>, destination: (view: V) => string }} spec
 */
export async function captureAll({ views, render, destination }) {
  const files = [];
  for (const view of views) files.push({ path: destination(view), data: await render(view) });
  writeAllOrNothing(files);
  return files;
}
