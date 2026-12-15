import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-admin-wordmark-geometry";
await mkdir(outputDir, { recursive: true });

const staff = {
  id: 1,
  openId: "fixture:admin-wordmark",
  name: "Fixture Operations Staff",
  email: "fixture.staff@example.test",
  role: "admin",
  staffRole: "operations_manager",
  allowedAdminPages: ["/admin", "/admin/orders", "/admin/products", "/admin/settings", "/admin/copilot"],
};

function response(json) {
  return JSON.stringify({ result: { data: { json } } });
}

async function installFixture(page) {
  await page.route("**/api/trpc/**", async route => {
    const url = new URL(route.request().url());
    const procedure = decodeURIComponent(url.pathname.split("/api/trpc/")[1] ?? "").split(",")[0];
    let json = [];
    if (procedure === "auth.me") json = staff;
    else if (procedure === "admin.stats") json = { totalRevenue: 0, totalOrders: 0, totalCustomers: 0, totalProducts: 0, pendingOrders: 0, lowStockCount: 0, unreadMessages: 0 };
    else if (["admin.revenueByDay", "admin.recentOrders", "products.lowStock"].includes(procedure)) json = [];
    await route.fulfill({ status: 200, contentType: "application/json", body: response(json) });
  });
}

async function inspect(page, selector, expectedVariant) {
  const metric = await page.locator(selector).evaluate((element, variant) => {
    const wordmark = element;
    const wrapper = wordmark.parentElement;
    if (!wrapper) throw new Error("Wordmark or wrapper unavailable");
    const wordmarkBox = wordmark.getBoundingClientRect();
    const wrapperBox = wrapper.getBoundingClientRect();
    const style = getComputedStyle(wordmark);
    return {
      variant: wordmark.getAttribute("data-brand-variant"),
      source: wordmark.getAttribute("data-brand-source"),
      fontFamily: style.fontFamily,
      wordmark: { left: wordmarkBox.left, top: wordmarkBox.top, right: wordmarkBox.right, bottom: wordmarkBox.bottom, width: wordmarkBox.width, height: wordmarkBox.height },
      wrapper: { left: wrapperBox.left, top: wrapperBox.top, right: wrapperBox.right, bottom: wrapperBox.bottom, width: wrapperBox.width, height: wrapperBox.height },
    };
  }, expectedVariant);

  const fails = [
    metric.variant !== expectedVariant ? "wrong wordmark variant" : null,
    metric.source !== "approved-customer-wordmark" ? "wrong wordmark source" : null,
    !metric.fontFamily.includes("Georgia") ? "wordmark no longer uses approved serif styling" : null,
    metric.wordmark.width / metric.wordmark.height < 1.5 ? "rendered wordmark is not proportionately horizontal" : null,
    metric.wordmark.left < metric.wrapper.left - 0.5 ? "left wordmark edge is clipped" : null,
    metric.wordmark.top < metric.wrapper.top - 0.5 ? "top wordmark edge is clipped" : null,
    metric.wordmark.right > metric.wrapper.right + 0.5 ? "right wordmark edge is clipped" : null,
    metric.wordmark.bottom > metric.wrapper.bottom + 0.5 ? "bottom wordmark edge is clipped" : null,
  ].filter(Boolean);
  if (fails.length) throw new Error(`${selector}: ${fails.join(", ")}; ${JSON.stringify({ metric })}`);
  return { selector, expectedVariant, metric };
}

const browser = await chromium.launch({ headless: true });
try {
  const results = [];

  const loginContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const login = await loginContext.newPage();
  await login.goto(`${baseUrl}/admin/login`, { waitUntil: "networkidle" });
  await login.getByRole("heading", { name: /welcome back/i }).waitFor();
  results.push(await inspect(login, ".admin-login-editorial .admin-brand .atelier-wordmark", "dark"));
  await login.screenshot({ path: resolve(outputDir, "desktop-login-wordmark.png"), fullPage: true });
  await loginContext.close();

  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const desktop = await desktopContext.newPage();
  await installFixture(desktop);
  await desktop.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await desktop.locator(".admin-sidebar .admin-brand .atelier-wordmark").waitFor();
  results.push(await inspect(desktop, ".admin-sidebar .admin-brand .atelier-wordmark", "light"));
  await desktop.screenshot({ path: resolve(outputDir, "desktop-sidebar-wordmark.png"), fullPage: true });
  await desktopContext.close();

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mobile = await mobileContext.newPage();
  await installFixture(mobile);
  await mobile.goto(`${baseUrl}/admin`, { waitUntil: "networkidle" });
  await mobile.getByRole("button", { name: "Open navigation" }).click();
  await mobile.locator(".admin-mobile-dialog").waitFor({ state: "visible" });
  results.push(await inspect(mobile, ".admin-mobile-dialog .admin-brand .atelier-wordmark", "light"));
  await mobile.screenshot({ path: resolve(outputDir, "mobile-drawer-wordmark.png"), fullPage: true });
  await mobileContext.close();

  console.log(JSON.stringify({ baseUrl, fixtureOnly: true, databaseWrites: 0, checks: results.length, results, outputDir, result: "passed" }, null, 2));
} finally {
  await browser.close();
}
