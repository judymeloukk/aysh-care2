// TC-E2E-05: keyboard only (web capstone 2.1c, WCAG 2.1.1 Keyboard, 2.1.2 No Keyboard Trap, 2.4.1 Bypass Blocks,
// 2.4.7 Focus Visible). On every key page of each role, using the Tab key alone:
//  - the first stop is the "Skip to content" link, and Enter on it moves focus into the main content;
//  - every stop is on screen and shows a focus outline;
//  - Tab never gets stuck: it moves through the page and comes back round to the start;
//  - every visible link, button and form field is reached.
// The skin care product view (the one dialog on the site) opens with Enter and closes with Escape.
import { expect, test, type Page } from "@playwright/test";
import { authFile, type RoleName } from "./helpers";

const PAGES: Record<RoleName | "guest", string[]> = {
  guest: ["/", "/medicine", "/skin-care", "/product/1", "/login", "/register", "/forgot-password", "/credits"],
  customer: ["/cart", "/checkout", "/orders", "/account", "/prescriptions"],
  pharmacist: ["/staff", "/staff/orders", "/staff/prescriptions", "/staff/inventory"],
  admin: ["/admin", "/admin/products", "/admin/products/new", "/admin/categories", "/admin/users", "/admin/settings", "/admin/audit"],
};
const MAX_STOPS = 400;

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expect(page.locator(".loading")).toHaveCount(0);
  await expect(page.locator(".skin-loader")).toHaveCount(0, { timeout: 60_000 });
}

/** Describes the focused element, marks it as reached and checks that it is on screen with a visible outline. */
const stop = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    // nextjs-portal is the Next.js error overlay of the dev server (not in production builds).
    if (!el || el === document.body || el === document.documentElement || el.tagName === "NEXTJS-PORTAL") return null;
    el.dataset.kbdReached = "1";
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const ring = (x: CSSStyleDeclaration) => (x.outlineStyle !== "none" && parseFloat(x.outlineWidth) >= 1) || x.boxShadow !== "none";
    const wrapper = el.parentElement ? getComputedStyle(el.parentElement) : null; // a search pill draws the ring round the field
    const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}"`;
    return {
      label,
      key: el.dataset.kbdKey ?? (el.dataset.kbdKey = String(Math.random())),
      onScreen: r.width > 0 && r.height > 0 && s.visibility !== "hidden",
      outlined: ring(s) || (!!wrapper && ring(wrapper)),
      dateField: el instanceof HTMLInputElement && /^(date|time|datetime-local|month|week)$/.test(el.type),
    };
  });

/** Visible, enabled controls that Tab should reach but did not. */
const unreached = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")]
      .filter((el) => {
        if (el.dataset.kbdReached || el.dataset.kbdWasDisabled || el.tabIndex < 0 || (el as HTMLButtonElement).disabled) return false;
        if ((el as HTMLInputElement).type === "hidden" || el.closest("[inert], [aria-hidden='true']")) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      })
      // A group of radio buttons is one Tab stop: the arrow keys move inside it.
      .filter((el) => !(el instanceof HTMLInputElement && el.type === "radio" && document.querySelector(`input[type=radio][name="${el.name}"][data-kbd-reached]`)))
      .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}"`),
  );

// Reduced motion: the walk tests the keyboard, not the decorative animations (snow, 3D loading girl), which only slow
// every step down on a CI runner without a graphics card.
test.use({ reducedMotion: "reduce" });

for (const [role, paths] of Object.entries(PAGES) as Array<[RoleName | "guest", string[]]>) {
  test.describe(`${role} pages work with the keyboard alone`, () => {
    if (role !== "guest") test.use({ storageState: authFile(role) });

    for (const path of paths) {
      test(path, async ({ page }) => {
        // The 3D skin care page renders every frame in software on a CI runner (no graphics card): its walk takes about
        // 1.5 min there and has run past 2 min on a slow runner.
        test.setTimeout(path === "/skin-care" ? 240_000 : 120_000);
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto(path);
        await settle(page);

        // Skip link first; Enter on it lands in the main content.
        await page.keyboard.press("Tab");
        await expect.soft(page.locator(":focus"), "first Tab stop").toHaveClass(/skip-link/);
        await page.keyboard.press("Enter");
        await page.keyboard.press("Tab");
        const inMain = await page.evaluate(() => !!document.getElementById("main")?.contains(document.activeElement));
        expect.soft(inMain, 'Tab after "Skip to content" is inside the main content').toBe(true);

        // Walk the whole page from the top. Controls disabled at the start are skipped by Tab, rightly; some become
        // enabled during the walk (scrolling turns the skin care wheel, which enables "Previous product").
        await page.goto(path);
        await settle(page);
        await page.evaluate(() => document.querySelectorAll<HTMLElement>(":disabled").forEach((el) => (el.dataset.kbdWasDisabled = "1")));
        const seen: string[] = [];
        let last: string | null = null;
        let first: string | null = null;
        let wrapped = false;
        for (let i = 0; i < MAX_STOPS; i++) {
          await page.keyboard.press("Tab");
          const s = await stop(page);
          if (!s) {
            if (seen.length) wrapped = true; // left the page (to the browser) after the last stop
            if (seen.length) break;
            continue;
          }
          // Tab steps through the day, month and year inside one date field.
          if (s.key === last && s.dateField) continue;
          last = s.key;
          if (s.key === first) {
            wrapped = true;
            break;
          }
          expect.soft(seen.includes(s.key), `Tab came back to ${s.label} before the end of the page (keyboard trap)`).toBe(false);
          if (seen.includes(s.key)) break;
          first ??= s.key;
          seen.push(s.key);
          expect.soft(s.onScreen, `focused ${s.label} is not visible`).toBe(true);
          expect.soft(s.outlined, `focused ${s.label} shows no focus outline`).toBe(true);
        }
        expect.soft(wrapped, `Tab did not get through the page in ${MAX_STOPS} stops`).toBe(true);
        expect.soft(await unreached(page), "controls Tab never reached").toEqual([]);
      });
    }
  });
}

test("the skin care product view opens with Enter and closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/skin-care");
  await settle(page);
  test.skip((await page.locator(".skin__stage").count()) === 0, "No WebGL here: the page shows the plain product grid");
  await page.locator(".skin__stage").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "All products" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".skin__stage")).toBeFocused();
});
