// TC-E2E-01: a customer orders with cash on delivery; the pharmacist confirms the order and the customer's order page
// updates without a reload (Socket.IO). Covers UC-05, UC-06, UC-08 and UC-10 end to end.
import { expect, test } from "@playwright/test";
import { authFile, emptyCart, plainProduct } from "./helpers";

test("customer checks out, pharmacist confirms, the customer sees it live", async ({ browser }) => {
  const customer = await browser.newContext({ storageState: authFile("customer") });
  const page = await customer.newPage();
  await emptyCart(page);
  const product = await plainProduct(page);

  // Add to cart from the product page.
  await page.goto(`/product/${product.id}`);
  await expect(page.getByRole("heading", { level: 1, name: product.name })).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("link", { name: /Cart, 1 item/ })).toBeVisible();

  // Cart → checkout → place the order.
  await page.goto("/cart");
  await expect(page.getByText(product.name).first()).toBeVisible();
  await page.getByRole("link", { name: "Go to checkout" }).click();
  await expect(page.getByRole("heading", { name: "Delivery and payment" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
  await page.getByRole("button", { name: "Place order" }).click();
  await page.waitForURL(/\/checkout\/done\/\d+/);
  await expect(page.getByRole("heading", { name: "Your order is in." })).toBeVisible();
  const orderId = Number(/\/checkout\/done\/(\d+)/.exec(page.url())![1]);

  // The customer watches the order page.
  await page.goto(`/orders/${orderId}`);
  const status = page.locator(".badge-status").first();
  await expect(status).toHaveText("Pending");

  // The pharmacist confirms it in another browser.
  const staff = await browser.newContext({ storageState: authFile("pharmacist") });
  const desk = await staff.newPage();
  await desk.goto(`/staff/orders/${orderId}`);
  await desk.getByRole("button", { name: "Confirm the order" }).click();
  await expect(desk.locator(".badge-status").first()).toHaveText("Confirmed");

  // The customer's page changes on its own: no reload.
  await expect(status).toHaveText("Confirmed");

  await staff.close();
  await customer.close();
});
