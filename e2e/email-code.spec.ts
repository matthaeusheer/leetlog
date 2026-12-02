import { randomUUID } from "node:crypto";
import { messagesTo } from "../supabase/tests/mailpit";
import { E2E_DOMAIN } from "./support/accounts";
import {
  codeFor,
  emailCodeBlock,
  expect,
  requestCode,
  signInByEmailCode,
  test,
  wrongCode,
} from "./support/fixtures";
import { userIdFor } from "./support/stack";

// Email code sign-in (ADR 0018), in the browser against the real server actions, Auth and Mailpit.

const welcome = "Welcome to LeetLog!";

test("a new address signs up by Email code and lands on its own Dashboard", async ({
  page,
  freshEmail,
  step,
}) => {
  const email = await freshEmail();
  await page.goto("/login");
  await step("login");

  await emailCodeBlock(page).emailField.fill(email);
  await step("email-entered");
  await signInByEmailCode(page, email, step);

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: welcome })).toBeVisible();
  await step("dashboard");
  expect(await userIdFor(email)).not.toBeNull();
});

test("a wrong code shows an error and keeps the field; the right code then signs in", async ({
  page,
  freshEmail,
  step,
}) => {
  const email = await freshEmail();
  const block = emailCodeBlock(page);
  await page.goto("/login");
  const since = await requestCode(page, email);
  const code = await codeFor(email, since);

  await block.codeField.fill(wrongCode(code));
  await expect(page.getByText("That code isn't right. Check it and try again.")).toBeVisible();
  await expect(block.codeField).toBeVisible();
  await step("wrong-code");

  const leaving = page.waitForURL("/");
  await block.codeField.fill(code);
  await leaving;
  await expect(page.getByRole("heading", { name: welcome })).toBeVisible();
  await step("signed-in");
});

test("'Use a different email' goes back to email entry", async ({ page, freshEmail, step }) => {
  const email = await freshEmail();
  const block = emailCodeBlock(page);
  await page.goto("/login");
  await requestCode(page, email);
  await step("code-step");

  await block.codeForm.getByRole("button", { name: "Use a different email" }).click();
  await expect(block.codeForm).toHaveCount(0);
  await expect(block.emailField).toBeVisible();
  await expect(block.emailField).toBeFocused();
  await step("email-step-again");

  // A typo is caught before anything is sent.
  await block.emailField.fill("not-an-email");
  await block.sendButton.click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await step("invalid-email");
});

test("an address not on the invite list gets the invite-only notice and no email", async ({
  page,
  step,
}) => {
  const email = `uninvited-${randomUUID()}@${E2E_DOMAIN}`;
  const block = emailCodeBlock(page);
  await page.goto("/login");
  await block.emailField.fill(email);
  await block.sendButton.click();

  await expect(block.emailForm.getByText("This site is invite-only")).toBeVisible();
  await expect(block.codeForm).toHaveCount(0);
  await step("invite-only");
  // The allowlist is checked before Supabase is asked: no email, no auth user.
  expect(await messagesTo(email)).toEqual([]);
  expect(await userIdFor(email)).toBeNull();
});

test("a protected page sends a visitor to log in, then back to that page", async ({
  page,
  freshEmail,
  step,
}) => {
  const email = await freshEmail();
  await page.goto("/tracker");
  await expect(page).toHaveURL(/\/login\?next=%2Ftracker$/);
  await step("login-with-next");

  await signInByEmailCode(page, email, step);
  await expect(page).toHaveURL("/tracker");
  await expect(page).toHaveTitle(/Tracker/);
  await step("tracker");
});

test("signedInPage starts on a new user's own Dashboard, and the session survives a reload", async ({
  signedInPage: { page },
  step,
}) => {
  await page.reload();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: welcome })).toBeVisible();
  await step("dashboard-after-reload");
});
