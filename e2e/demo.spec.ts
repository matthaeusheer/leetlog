import { expect, signInByEmailCode, test } from "./support/fixtures";

// The Demo (docs/specs/demo-mode.md) runs as the suite's own Demo user (e2e/global-setup.ts).

test("from the Demo, 'Create account' and an Email code lead to the user's own empty Dashboard", async ({
  page,
  context,
  freshEmail,
  step,
}) => {
  const email = await freshEmail();
  const demoNotice = page.getByRole("complementary", { name: "Demo notice" });

  await page.goto("/demo");
  await expect(page).toHaveURL("/");
  await expect(demoNotice).toBeVisible();
  await step("demo-dashboard");

  await page.getByRole("link", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL("/login?mode=signup");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await step("signup-page");

  await signInByEmailCode(page, email, step);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Welcome to LeetLog!" })).toBeVisible();
  await expect(demoNotice).toHaveCount(0);
  expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain("ll_demo");
  await step("own-dashboard");
});
