import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-admin-mobile-drawer-audit";
await mkdir(outputDir, { recursive: true });

const staff = {
  id: 1,
  openId: "fixture:admin-drawer",
  name: "Fixture Operations Staff",
  email: "fixture.staff@example.test",
  role: "admin",
  staffRole: "operations_manager",
  allowedAdminPages: ["/admin", "/admin/orders", "/admin/products", "/admin/settings", "/admin/copilot"],
};

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await page.route("**/api/trpc/**", async route => {
    const url = new URL(route.request().url());
    const procedure = decodeURIComponent(url.pathname.split("/api/trpc/")[1] ?? "").split(",")[0];
    let json = [];
    if (procedure === "auth.me") json = staff;
    else if (procedure === "admin.stats") json = { totalRevenue: 0, totalOrders: 0, totalCustomers: 0, totalProducts: 0, pendingOrders: 0, lowStockCount: 0, unreadMessages: 0 };
    else if (["admin.revenueByDay", "admin.recentOrders", "products.lowStock"].includes(procedure)) json = [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { data: { json } } }) });
  });

  await page.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open navigation" }).click();
  const dialog = page.locator(".admin-mobile-dialog");
  await dialog.waitFor({ state: "visible" });
  const styles = await page.evaluate(() => {
    const inspect = selector => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, color: style.color, filter: style.filter, opacity: style.opacity, border: style.borderColor };
    };
    return {
      drawer: inspect(".admin-mobile-dialog"),
      brand: inspect(".admin-mobile-brand .admin-brand .atelier-wordmark"),
      nav: inspect(".admin-mobile-dialog .admin-nav-item:not([aria-current='page'])"),
      summary: inspect(".admin-mobile-dialog .admin-navigation summary"),
      button: inspect(".admin-mobile-dialog .admin-button-secondary"),
    };
  });
  const expected = {
    drawerBackground: "rgb(32, 36, 43)",
    navColor: "rgb(217, 225, 236)",
    summaryColor: "rgb(169, 182, 200)",
    buttonColor: "rgb(255, 255, 255)",
  };
  if (styles.drawer?.background !== expected.drawerBackground) throw new Error(`Expected dark drawer background, received ${styles.drawer?.background}`);
  if (styles.nav?.color !== expected.navColor) throw new Error(`Expected visible drawer navigation, received ${styles.nav?.color}`);
  if (styles.summary?.color !== expected.summaryColor) throw new Error(`Expected visible drawer labels, received ${styles.summary?.color}`);
  if (styles.button?.color !== expected.buttonColor) throw new Error(`Expected visible drawer sign-out control, received ${styles.button?.color}`);
  if (styles.brand?.color !== "rgb(243, 245, 242)") throw new Error(`Expected approved light serif wordmark, received ${JSON.stringify(styles.brand)}`);
  await page.screenshot({ path: resolve(outputDir, "mobile-admin-drawer.png"), fullPage: true });
  await context.close();
  console.log(JSON.stringify({ baseUrl, fixtureOnly: true, screenshot: resolve(outputDir, "mobile-admin-drawer.png"), styles, result: "passed" }, null, 2));
} finally {
  await browser.close();
}
