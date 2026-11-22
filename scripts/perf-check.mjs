// Lighthouse + server timing check for the landing page and the app pages (docs/specs/performance-pass.md).
//
//   pnpm seed:perf                       # a bigger local account (perf@leetlog.test)
//   pnpm build && pnpm start -p 3210     # Lighthouse needs a production build
//   node scripts/perf-check.mjs http://localhost:3210 [--runs 3] [--json out.json] [--only /home,/login]
//
// Needs the local Supabase stack, NEXT_PUBLIC_SUPABASE_* in the environment (as for the app) and a
// Chromium (CHROME_PATH, e.g. Playwright's). Lighthouse itself is fetched on demand with npx.
// It signs in as the perf user over HTTP, so the app pages are measured logged in.
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServerClient } from "@supabase/ssr";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const base =
  args.find((arg, i) => !arg.startsWith("--") && !args[i - 1]?.startsWith("--")) ??
  "http://localhost:3000";
const runs = Number(flag("runs", 3));
const jsonOut = flag("json");
const ALL_PAGES = [
  { path: "/home", auth: false },
  { path: "/login", auth: false },
  { path: "/", auth: true },
  { path: "/tracker", auth: true },
  { path: "/graph", auth: true },
  { path: "/templates", auth: true },
  { path: "/patterns", auth: true },
];
const only = flag("only"); // e.g. --only /home,/login
const PAGES = only ? ALL_PAGES.filter((page) => only.split(",").includes(page.path)) : ALL_PAGES;

// Sign in and capture the session cookies exactly as the app's server client writes them.
const jar = new Map();
const supabase = createServerClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) jar.set(name, value);
      },
    },
  },
);
const { error } = await supabase.auth.signInWithPassword({
  email: "perf@leetlog.test",
  password: "leetlog-dev-password",
});
if (error) throw new Error(`Sign-in failed (run pnpm seed:perf): ${error.message}`);
const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const kb = (bytes) => (bytes / 1024).toFixed(0);

async function serverTiming(path, auth) {
  const times = [];
  let bytes = 0;
  for (let i = 0; i < 7; i++) {
    const started = performance.now();
    // Fresh connection each time: Next closes idle keep-alive sockets and undici reports it as an error.
    const response = await fetch(base + path, {
      headers: { ...(auth ? { cookie } : {}), connection: "close" },
      redirect: "manual",
    });
    const body = await response.arrayBuffer();
    if (response.status !== 200) throw new Error(`${path} answered ${response.status}`);
    if (i > 0) times.push(performance.now() - started); // The first request warms the server.
    bytes = body.byteLength;
  }
  return { ms: median(times), htmlKb: bytes / 1024 };
}

/** A free port for the browser's debugging endpoint, so two runs never share a Chromium. */
const PORT = await new Promise((resolve) => {
  const probe = createServer();
  probe.listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

/** A fresh Chromium (empty profile, so a cold cache every run) with remote debugging on. */
function launchChrome() {
  const dir = join(tmpdir(), `perf-chrome-${process.pid}-${Math.random().toString(36).slice(2)}`);
  const chrome = spawn(
    process.env.CHROME_PATH ?? "chromium",
    [
      "--headless=new",
      "--no-sandbox",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${dir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  chrome.on("error", (error) => {
    throw new Error(`Could not start Chromium (set CHROME_PATH): ${error.message}`);
  });
  return async () => {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill();
    await exited;
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
}

/** Put the session cookies into the browser Lighthouse drives (its own header option drops them). */
async function loadSessionCookies() {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    targets = await fetch(`http://127.0.0.1:${PORT}/json`).then(
      (r) => r.json(),
      () => null,
    );
    if (!targets) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!targets) throw new Error("Chromium did not open its debugging port.");
  const socket = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve));
  let id = 0;
  for (const [name, value] of jar) {
    const done = new Promise((resolve) => {
      const mine = ++id;
      socket.addEventListener("message", function onMessage(event) {
        if (JSON.parse(event.data).id === mine) {
          socket.removeEventListener("message", onMessage);
          resolve();
        }
      });
      socket.send(
        JSON.stringify({
          id: mine,
          method: "Network.setCookie",
          params: { name, value, url: base, path: "/" },
        }),
      );
    });
    await done;
  }
  socket.close();
}

async function lighthouse(path, auth) {
  const quit = launchChrome();
  try {
    if (auth) await loadSessionCookies();
    return runLighthouse(path, auth);
  } finally {
    await quit();
  }
}

function runLighthouse(path, auth) {
  const out = join(tmpdir(), `lh-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
  const cliArgs = [
    "--yes",
    "lighthouse@13",
    base + path,
    `--port=${PORT}`,
    "--output=json",
    `--output-path=${out}`,
    "--only-categories=performance",
    "--quiet",
  ];
  // Signed out for /home; signed in (cookies kept) for the app pages.
  if (auth) cliArgs.push("--disable-storage-reset");
  execFileSync("npx", cliArgs, { stdio: "inherit" });
  const report = JSON.parse(readFileSync(out, "utf8"));
  rmSync(out);
  const audit = (id) => report.audits[id];
  // A redirect to /login would silently measure the wrong page.
  if (new URL(report.finalDisplayedUrl).pathname !== path) {
    throw new Error(`${path} ended up on ${report.finalDisplayedUrl}`);
  }
  const scripts = audit("network-requests").details.items.filter(
    (r) => r.resourceType === "Script",
  );
  return {
    score: Math.round(report.categories.performance.score * 100),
    fcp: audit("first-contentful-paint").numericValue,
    lcp: audit("largest-contentful-paint").numericValue,
    tbt: audit("total-blocking-time").numericValue,
    cls: audit("cumulative-layout-shift").numericValue,
    totalKb: audit("total-byte-weight").numericValue / 1024,
    jsKb: scripts.reduce((sum, r) => sum + r.transferSize, 0) / 1024,
  };
}

if (!(runs >= 1)) throw new Error("--runs needs a positive number.");
if (PAGES.length === 0) {
  throw new Error(`--only matched no page; choose from ${ALL_PAGES.map((page) => page.path)}.`);
}
const results = [];
for (const { path, auth } of PAGES) {
  const timing = await serverTiming(path, auth);
  const lh = [];
  for (let i = 0; i < runs; i++) {
    lh.push(await lighthouse(path, auth));
  }
  const row = { path, ...timing };
  for (const key of ["score", "fcp", "lcp", "tbt", "cls", "totalKb", "jsKb"]) {
    row[key] = median(lh.map((run) => run[key]));
  }
  results.push(row);
}

console.log(
  `\nMedian of ${runs} Lighthouse runs (mobile preset, simulated throttling); server time = median of 6 requests\n`,
);
console.log(
  "page        score  FCP ms  LCP ms  TBT ms   CLS  transfer KB  JS KB  server ms  HTML KB",
);
for (const r of results) {
  console.log(
    `${r.path.padEnd(11)} ${String(r.score).padStart(5)} ${r.fcp.toFixed(0).padStart(7)} ${r.lcp.toFixed(0).padStart(7)} ${r.tbt.toFixed(0).padStart(7)} ${r.cls.toFixed(3).padStart(6)} ${kb(r.totalKb * 1024).padStart(11)} ${kb(r.jsKb * 1024).padStart(6)} ${r.ms.toFixed(0).padStart(10)} ${r.htmlKb.toFixed(0).padStart(8)}`,
  );
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 2));
