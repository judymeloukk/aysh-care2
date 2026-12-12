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

  // TC-47 / NFR-022: hiding a product and deactivating an account ask first; cancelling changes nothing.
  test("confirms before hiding a product or deactivating an account", async ({ page }) => {
    const products = (await (await page.request.get("/api/v1/products?pageSize=1")).json()) as { items: Array<{ name: string }> };
    const name = products.items[0].name;
    await page.goto("/admin/products");
    await page.getByLabel("Name or manufacturer").fill(name);
    await page.getByRole("button", { name: "Filter" }).click();
    const row = page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

    let asked = "";
    page.once("dialog", (d) => {
      asked = d.message();
      void d.dismiss();
    });
    await row.getByRole("button", { name: "Hide" }).click();
    await expect.poll(() => asked).toContain(name);
    await expect(row.getByRole("cell", { name: "In the shop" })).toBeVisible();

    page.once("dialog", (d) => void d.accept());
    await row.getByRole("button", { name: "Hide" }).click();
    await expect(row.getByRole("cell", { name: "Hidden" })).toBeVisible();
    await row.getByRole("button", { name: "Restore" }).click(); // put it back for the other tests
    await expect(row.getByRole("cell", { name: "In the shop" })).toBeVisible();

    const users = (await (await page.request.get("/api/v1/admin/users?q=customer%40ayshcare.test")).json()) as { items: Array<{ id: number }> };
    await page.goto(`/admin/users/${users.items[0].id}`);
    asked = "";
    page.once("dialog", (d) => {
      asked = d.message();
      void d.dismiss();
    });
    await page.getByRole("button", { name: "Deactivate account" }).click();
    await expect.poll(() => asked).toContain("Deactivate the account");
    await expect(page.getByRole("button", { name: "Deactivate account" })).toBeVisible();
  });
});
