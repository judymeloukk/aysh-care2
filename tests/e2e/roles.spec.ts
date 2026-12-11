// TC-E2E-03: role-based access (FR-010, NFR-012) and an admin task (UC-14: categories).
import { expect, test } from "@playwright/test";
import { authFile } from "./helpers";

test("guests are sent to log in with a return address", async ({ page }) => {
  await page.goto("/orders");
  await page.waitForURL(/\/login\?next=%2Forders/);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
});

test.describe("a customer", () => {
  test.use({ storageState: authFile("customer") });
  test("cannot open the admin or pharmacist desk", async ({ page }) => {
    for (const path of ["/admin", "/staff/orders"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "This page is not available for your account." })).toBeVisible();
    }
    const api = await page.request.get("/api/v1/admin/users");
    expect(api.status()).toBe(403);
  });
});

test.describe("a pharmacist", () => {
  test.use({ storageState: authFile("pharmacist") });
  test("cannot open the admin area", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "This page is not available for your account." })).toBeVisible();
  });
});

test.describe("an admin", () => {
  test.use({ storageState: authFile("admin") });
  test("adds a category, sees it in the shop filter, then deletes it", async ({ page }) => {
    const name = `E2E Category ${Date.now()}`;
    await page.goto("/admin/categories");
    await page.getByRole("button", { name: "Add category" }).click();
    await expect(page.getByText("This field is required.")).toBeVisible(); // live validation stops an empty name
    await page.getByLabel("Name").last().fill(name);
    await page.getByRole("button", { name: "Add category" }).click();
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toBeVisible();

    const shop = await page.context().newPage();
    await shop.goto("/medicine");
    await expect(shop.getByText(name).first()).toBeVisible();
    await shop.close();

    page.once("dialog", (d) => d.accept());
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(row).toHaveCount(0);
  });
});
