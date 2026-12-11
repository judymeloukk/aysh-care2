// TC-E2E-04: every key page fits a 375 px phone screen without sideways scrolling (web capstone 2.1b), logs no
// errors in the browser console, and has no serious or critical accessibility problems in an axe-core scan
// (WCAG 2.1 A and AA rules).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { authFile, type RoleName } from "./helpers";

const PAGES: Record<RoleName | "guest", string[]> = {
  guest: ["/", "/medicine", "/skin-care", "/product/1", "/login", "/register", "/forgot-password", "/credits"],
  customer: ["/cart", "/checkout", "/orders", "/account", "/prescriptions"],
  pharmacist: ["/staff", "/staff/orders", "/staff/prescriptions", "/staff/inventory"],
  admin: ["/admin", "/admin/products", "/admin/products/new", "/admin/categories", "/admin/users", "/admin/settings", "/admin/audit"],
};

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expect(page.locator(".loading")).toHaveCount(0);
}

for (const [role, paths] of Object.entries(PAGES) as Array<[RoleName | "guest", string[]]>) {
  test.describe(`${role} pages`, () => {
    if (role !== "guest") test.use({ storageState: authFile(role) });

    test("fit a 375 px screen with no console errors", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setViewportSize({ width: 375, height: 812 });
      for (const path of paths) {
        errors.length = 0;
        await page.goto(path);
        await settle(page);
        const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth }));
        expect.soft(scroll, `${path} is wider than the screen`).toBeLessThanOrEqual(width);
        expect.soft(errors, `${path} console errors`).toEqual([]);
      }
    });

    test("have no serious accessibility problems", async ({ page }) => {
      for (const path of paths) {
        await page.goto(path);
        await settle(page);
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("canvas") // decorative snow and 3D layers
          .exclude(".site-footer__mark") // the large faded wordmark is a hidden logo; WCAG 1.4.3 exempts logotypes
          .analyze();
        const serious = result.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× ${v.nodes[0]?.target.join(" ")}: ${v.help}`);
        expect.soft(serious, `${path}`).toEqual([]);
      }
    });
  });
}
