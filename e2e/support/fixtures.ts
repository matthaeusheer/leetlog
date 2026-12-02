import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { latestEmailCode } from "../../supabase/tests/mailpit";
import { poolAddress } from "./accounts";
import { SCREENSHOTS_DIR } from "./paths";
import { deleteUser } from "./stack";

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function testFolder(testInfo: TestInfo): string {
  // titlePath: [file, ...describes, title]. The file name keeps two specs' tests apart.
  const name = testInfo.titlePath.map((part) => slug(part.replace(/\.spec\.ts$/, ""))).join("--");
  return join(SCREENSHOTS_DIR, testInfo.retry ? `${name}--retry${testInfo.retry}` : name);
}

/** Screenshots the page as step `name`, numbered in the order the test takes them. */
export type Step = (name: string) => Promise<void>;

/** The Email code block on /login: its two forms, scoped so the dev sign-in form never matches. */
export function emailCodeBlock(page: Page) {
  const emailForm = page.locator('[data-email-code="email"]');
  const codeForm = page.locator('[data-email-code="code"]');
  return {
    emailForm,
    codeForm,
    emailField: emailForm.getByLabel("Email", { exact: true }),
    sendButton: emailForm.getByRole("button", { name: "Continue with email", exact: true }),
    codeField: codeForm.getByLabel("Code", { exact: true }),
    sentTo: (email: string) => codeForm.getByText(`We sent a code to ${email}`, { exact: true }),
  };
}

/** Asks for a code on the open /login page and waits for the code step. Returns when it was asked. */
export async function requestCode(page: Page, email: string): Promise<Date> {
  const block = emailCodeBlock(page);
  await block.emailField.fill(email);
  const since = new Date();
  await block.sendButton.click();
  await expect(block.sentTo(email)).toBeVisible();
  return since;
}

/** The 6 digits of the newest Email code sent to `email` (since `since`), read from Mailpit. */
export function codeFor(email: string, since: Date): Promise<string> {
  return latestEmailCode(email, { since, timeoutMs: 15_000 });
}

/** A 6-digit code that is surely not `code`: every digit shifted by one. */
export function wrongCode(code: string): string {
  return code.replace(/\d/g, (d) => String((Number(d) + 1) % 10));
}

/**
 * Signs in by Email code on the open /login page: email, code from Mailpit, typed in (the 6th
 * digit submits), then waits for the page that loads after.
 */
export async function signInByEmailCode(page: Page, email: string, step?: Step): Promise<void> {
  const since = await requestCode(page, email);
  await step?.("code-step");
  const code = await codeFor(email, since);
  const leaving = page.waitForURL((url) => url.pathname !== "/login");
  await emailCodeBlock(page).codeField.pressSequentially(code);
  await leaving;
}

type Fixtures = {
  /** A fresh address on the allowlist; its auth user (if any) is deleted before and after. */
  freshEmail: () => Promise<string>;
  step: Step;
  /** The page, signed in by Email code as a new user (a fresh address), on their Dashboard. */
  signedInPage: { page: Page; email: string };
};

type WorkerFixtures = { addressCounter: { next: number } };

export const test = base.extend<Fixtures, WorkerFixtures>({
  addressCounter: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires an object pattern here.
    async ({}, use) => {
      await use({ next: 0 });
    },
    { scope: "worker" },
  ],

  freshEmail: async ({ addressCounter }, use, testInfo) => {
    const taken: string[] = [];
    await use(async () => {
      const email = poolAddress(testInfo.parallelIndex, addressCounter.next++);
      await deleteUser(email);
      taken.push(email);
      return email;
    });
    for (const email of taken) await deleteUser(email);
  },

  step: async ({ page }, use, testInfo) => {
    const folder = testFolder(testInfo);
    mkdirSync(folder, { recursive: true });
    let count = 0;
    await use(async (name) => {
      count += 1;
      const file = `${String(count).padStart(2, "0")}-${slug(name)}.png`;
      await page.screenshot({ path: join(folder, file) });
    });
  },

  signedInPage: async ({ page, freshEmail }, use) => {
    const email = await freshEmail();
    await page.goto("/login");
    await signInByEmailCode(page, email);
    await expect(page.getByRole("heading", { name: "Welcome to LeetLog!" })).toBeVisible();
    await use({ page, email });
  },
});

export { expect };
