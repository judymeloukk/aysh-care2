// TC-E2E-02: registration with live validation, e-mail verification from the outbox, and the first log-in
// (UC-01, UC-02; FR-001..FR-004).
import { expect, test } from "@playwright/test";
import { DEMO_PASSWORD, waitForEmail } from "./helpers";

test("the register form checks fields as the user types", async ({ page }) => {
  await page.goto("/register");
  const email = page.getByLabel("E-mail address");
  await email.fill("not-an-email");
  await email.blur();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Enter a valid e-mail address.")).toBeVisible();

  const password = page.getByLabel("Password", { exact: true });
  await password.fill("short");
  await password.blur();
  await expect(page.getByText("Use at least 8 characters. Include at least one digit.")).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check the highlighted fields." })).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeFocused();
});

test("a new customer registers, verifies the e-mail and logs in", async ({ page }) => {
  const address = `e2e${Date.now()}@ayshcare.test`;
  const password = `${DEMO_PASSWORD}x1`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("E2E Customer");
  await page.getByLabel("E-mail address").fill(address);
  await page.getByLabel("Mobile number").fill("01012345678");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Repeat the password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your e-mail" })).toBeVisible();

  const mail = await waitForEmail(address);
  const link = /https?:\/\/\S+\/verify\?token=[\w-]+/.exec(mail)?.[0];
  expect(link, "verification link in the e-mail").toBeTruthy();
  await page.goto(new URL(link!).pathname + new URL(link!).search);
  await expect(page.getByText("Your account is active. You can log in now.")).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("E-mail address").fill(address);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/medicine/);
});
