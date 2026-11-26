// Playwright smoke test for demo mode (docs/specs/demo-mode.md). Needs a running dev or
// production server with DEMO_ENABLED=true and the demo seed applied (pnpm seed:demo).
//
//   node scripts/demo-smoke.mjs [baseUrl] [--shots <dir>]
//
// Uses the `playwright` package and a Chromium (`npx playwright install chromium`); set
// PLAYWRIGHT_MODULE_DIR to a node_modules folder that holds playwright to use another install.
// Checks: entering the demo sets no Supabase session cookie, every nav page renders (no 5xx)
// with the banner, no account/billing/log-out affordances, mutation controls are disabled,
// and no Server Action is sent.

import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const shotsAt = args.indexOf("--shots");
const shotDir = shotsAt === -1 ? null : args[shotsAt + 1];
const base =
  args.find((arg, i) => !arg.startsWith("--") && i !== shotsAt + 1) ?? "http://localhost:3000";
const require = createRequire(`${process.env.PLAYWRIGHT_MODULE_DIR ?? process.cwd()}/`);
const { chromium } = require("playwright");
if (shotDir) mkdirSync(shotDir, { recursive: true });

const failures = [];
const check = (ok, message) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${message}`);
  if (!ok) failures.push(message);
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  colorScheme: "light",
});
const page = await context.newPage();
const actionPosts = [];
page.on("request", (request) => {
  if (request.method() === "POST" && request.headers()["next-action"]) {
    actionPosts.push(request.url());
  }
});
const shot = async (name) => {
  if (shotDir) await page.screenshot({ path: `${shotDir}/${name}.png` });
};

// Enter the demo.
const entry = await page.goto(`${base}/demo`, { waitUntil: "networkidle" });
check(
  entry?.status() === 200 && new URL(page.url()).pathname === "/",
  "/demo lands on the dashboard",
);
const cookies = await context.cookies();
check(
  !cookies.some((cookie) => cookie.name.startsWith("sb-")),
  "no Supabase session cookie in the browser",
);
check(
  cookies.some((cookie) => cookie.name === "ll_demo"),
  "ll_demo flag cookie is set",
);
await shot("dashboard");

// Every nav page: no 5xx, banner shown, no sign-out / account / billing.
for (const path of ["/", "/tracker", "/templates", "/patterns", "/graph"]) {
  const response = await page.goto(base + path, { waitUntil: "networkidle" });
  check((response?.status() ?? 500) < 500, `${path} renders without a 5xx`);
  check(
    await page.getByText("Read-only demo").first().isVisible(),
    `${path} shows the demo banner`,
  );
  check(
    (await page.getByText(/log out|sign out|billing|upgrade to pro/i).count()) === 0,
    `${path} hides log-out and billing`,
  );
  await shot(path === "/" ? "dashboard-2" : path.slice(1));
}
check(
  (await page.getByRole("button", { name: "Create account" }).count()) +
    (await page.getByRole("link", { name: "Create account" }).count()) >
    0,
  "Create account replaces the user menu",
);

// The Editor opens from a name, read-only.
for (const [list, label] of [
  ["/templates", "template"],
  ["/patterns", "pattern"],
]) {
  await page.goto(base + list, { waitUntil: "networkidle" });
  const name = page.locator("a[data-entry]").first();
  if (await name.count()) {
    await name.click();
    const sheet = page.getByRole("dialog");
    await sheet.waitFor();
    check(
      await sheet.getByRole("button", { name: "Save" }).isDisabled(),
      `${label} editor: Save is disabled`,
    );
    const fields = sheet.locator("input, textarea");
    let readOnly = (await fields.count()) > 0;
    for (let i = 0; i < (await fields.count()); i++) {
      readOnly &&= !(await fields.nth(i).isEditable());
    }
    check(readOnly, `${label} editor: every field is read-only`);
    check(
      (await sheet.getByRole("button", { name: /delete|remove/i }).count()) === 0,
      `${label} editor: no delete or remove`,
    );
    await shot(`${label}-editor`);
  } else check(false, `${list} has entries to open`);
}

// Account redirects home.
await page.goto(`${base}/account`, { waitUntil: "networkidle" });
check(new URL(page.url()).pathname === "/", "/account redirects to the dashboard");

// Tracker: controls disabled, nothing sent.
await page.goto(`${base}/tracker`, { waitUntil: "networkidle" });
check(await page.locator("[data-log-attempt]").isDisabled(), "Log attempt is disabled");
for (const label of [
  "Topic",
  "Difficulty",
  "Date",
  "Redo date",
  "Solved",
  "Time taken in minutes",
]) {
  const controls = page.getByLabel(label, { exact: true });
  const count = await controls.count();
  let allDisabled = count > 0;
  for (let i = 0; i < count; i++) allDisabled &&= await controls.nth(i).isDisabled();
  check(allDisabled, `${label} cells are disabled (${count})`);
}
check((await page.getByText("Delete attempt").count()) === 0, "no delete attempt entry");

// Clicking a disabled control does nothing and sends nothing.
await page.getByLabel("Time taken in minutes").first().click({ force: true });
await page.keyboard.press("Enter");
check(actionPosts.length === 0, `no Server Action was sent (${actionPosts.length})`);

// Problem sheet.
await page.goto(`${base}/tracker`, { waitUntil: "networkidle" });
// A Problem's name opens its details.
await page.locator('tbody button[data-cell$=":0"]').first().click();
const sheet = page.getByRole("dialog");
await sheet.getByRole("button", { name: "Log attempt" }).waitFor();
check(
  await sheet.getByRole("button", { name: "Log attempt" }).isDisabled(),
  "sheet: Log attempt is disabled",
);
check((await page.getByText("Delete problem").count()) === 0, "sheet: no delete");
await shot("problem-sheet");

// Exit.
await page.goto(`${base}/demo/exit`, { waitUntil: "networkidle" });
check(new URL(page.url()).pathname === "/home", "exit lands on /home");
check(
  !(await context.cookies()).some((cookie) => cookie.name === "ll_demo"),
  "exit clears the cookie",
);

await browser.close();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\ndemo smoke passed");
