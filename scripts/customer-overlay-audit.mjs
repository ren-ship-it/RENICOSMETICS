import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-customer-overlays";
await mkdir(outputDir, { recursive: true });

const consent = {
  essential: true,
  journeys: false,
  analytics: false,
  marketing: false,
  personalisation: false,
  version: "2026-09-22-journeys",
  timestamp: Date.now(),
};

const results = [];
async function record(page, name, locator, screenshot) {
  await locator.waitFor();
  const style = await locator.evaluate(element => {
    const computed = getComputedStyle(element);
    return { fontFamily: computed.fontFamily, color: computed.color, background: computed.backgroundColor };
  });
  if (!/DM Sans/i.test(style.fontFamily)) {
    throw new Error(`${name} does not use the customer sans: ${style.fontFamily}`);
  }
  results.push({ name, ...style });
  if (screenshot) await page.screenshot({ path: path.join(outputDir, screenshot), fullPage: false });
}

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(state => localStorage.setItem("reni_consent_v3", JSON.stringify(state)), consent);
  const page = await context.newPage();

  await page.goto(`${baseUrl}/products/dermashield`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /add to cart/i }).first().click();
  await record(page, "Cart drawer heading", page.getByRole("heading", { name: /your cart/i }), "desktop-cart-drawer-overlay.png");
  await record(page, "Cart drawer body", page.getByText(/Eligible for free Australian shipping|Add .* for free Australian shipping/i), null);
  await page.getByRole("button", { name: /close/i }).first().click();

  await page.goto(`${baseUrl}/shop`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /quick view/i }).first().click();
  await record(page, "Quick view heading", page.locator("#quick-view-title"), "desktop-quick-view-overlay.png");
  await page.getByRole("button", { name: /close quick view/i }).click();

  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /search/i }).click();
  await page.getByRole("searchbox", { name: /search query/i }).fill("dry skin");
  await record(page, "Search result name", page.getByText(/DERMASHIELD/i).first(), "desktop-search-overlay.png");
  await page.getByRole("button", { name: /close search/i }).click();

  await page.evaluate(() => document.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true, clientY: 0 })));
  await record(page, "Exit-intent heading", page.locator("#exit-intent-title"), "desktop-exit-intent-overlay.png");
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto(`${baseUrl}/contact`, { waitUntil: "networkidle" });
  await page.locator("form:has(#contact-name)").evaluate(form => { form.noValidate = true; });
  await page.getByRole("button", { name: "Send Message" }).click();
  const toaster = page.locator(".customer-toast-root");
  await page.locator(".customer-toast-root [data-sonner-toast]").waitFor();
  const toasterStyle = await toaster.evaluate(element => getComputedStyle(element).fontFamily);
  if (!/DM Sans/i.test(toasterStyle)) throw new Error(`Customer toaster does not use DM Sans: ${toasterStyle}`);
  results.push({ name: "Toast root", fontFamily: toasterStyle, color: "component root", background: "component root" });
  await context.close();

  const consentContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const consentPage = await consentContext.newPage();
  await consentPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await record(consentPage, "Cookie consent text", consentPage.locator("#cookie-consent-title"), "mobile-cookie-consent-overlay.png");
  await consentContext.close();
} finally {
  await browser.close();
}

console.log(JSON.stringify({ baseUrl, outputDir, overlays: results.length, results, submittedEmail: false, submittedPayment: false }, null, 2));
