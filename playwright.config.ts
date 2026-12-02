import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { E2E_ALLOWED_EMAILS, E2E_DEMO_EMAIL, MAX_WORKERS } from "./e2e/support/accounts";
import { RESULTS_DIR } from "./e2e/support/paths";

/**
 * E2E suite (docs/testing/e2e.md): Chromium against a production build (`next start`) on the local
 * Supabase stack. Run it with `pnpm e2e`, which exports the stack's URL and keys and builds first.
 */
const ci = Boolean(process.env.CI);
const port = Number(process.env.E2E_PORT || 3100);
const baseURL = `http://127.0.0.1:${port}`;
// The VM is small: one worker locally. CI runners have room for two.
const workers = Math.min(ci ? 2 : 1, MAX_WORKERS);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  outputDir: join(RESULTS_DIR, "artifacts"),
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: join(RESULTS_DIR, "report"), open: "never" }],
    ...(ci ? ([["github"]] as const) : []),
  ],
  use: {
    baseURL,
    // Traces and screenshots only for failures; each test also saves its named step screenshots.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // E2E_CHROMIUM_PATH: a local Chromium when the one for this Playwright version is not installed.
    launchOptions: process.env.E2E_CHROMIUM_PATH
      ? { executablePath: process.env.E2E_CHROMIUM_PATH }
      : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm exec next start --port ${port} --hostname 127.0.0.1`,
    url: `${baseURL}/home`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      // Every pool address is invited; anything else gets the invite-only notice.
      ALLOWED_EMAILS: E2E_ALLOWED_EMAILS.join(","),
      DEMO_ENABLED: "true",
      DEMO_USER_EMAIL: E2E_DEMO_EMAIL,
      DEMO_USER_PASSWORD: process.env.E2E_DEMO_PASSWORD ?? "",
      // No "View as persona" switcher from a developer's own .env files.
      ADMIN_EMAILS: "",
    },
  },
});
