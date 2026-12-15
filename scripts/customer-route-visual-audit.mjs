import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-customer-route-visuals";
await mkdir(outputDir, { recursive: true });
const results = [];

const consent = {
  essential: true,
  journeys: false,
  analytics: false,
  marketing: false,
  personalisation: false,
  version: "2026-09-22-journeys",
  timestamp: Date.now(),
};

async function screenshotRoute(page, name, url) {
  await page.goto(`${baseUrl}${url}`, { waitUntil: "networkidle" });
  await page.waitForFunction(
    () => !document.body.innerText.includes("Loading Reni Cosmetics"),
    { timeout: 15_000 },
  );
  await page.waitForTimeout(250);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) throw new Error(`${url} has horizontal page overflow`);
  await page.screenshot({ path: path.join(outputDir, name), fullPage: true });
  results.push({ name, url, overflow: false });
}

const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { label: "desktop", width: 1440, height: 1000 },
    { label: "mobile", width: 390, height: 844, isMobile: true },
  ]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile });
    await context.addInitScript(state => localStorage.setItem("reni_consent_v3", JSON.stringify(state)), consent);
    const page = await context.newPage();
    await screenshotRoute(page, `${viewport.label}-home.png`, "/");
    await screenshotRoute(page, `${viewport.label}-shop.png`, "/shop");
    await screenshotRoute(page, `${viewport.label}-product.png`, "/products/dermashield");
    await screenshotRoute(page, `${viewport.label}-product-core.png`, "/products/neurovectrix-core");
    await screenshotRoute(page, `${viewport.label}-about.png`, "/about");
    await screenshotRoute(page, `${viewport.label}-bundle.png`, "/bundle");
    await screenshotRoute(page, `${viewport.label}-quiz.png`, "/quiz");
    await screenshotRoute(page, `${viewport.label}-journal.png`, "/journal");
    await screenshotRoute(page, `${viewport.label}-journal-article.png`, "/journal/inflammaging-hidden-driver-structural-aging");
    await screenshotRoute(page, `${viewport.label}-returns-policy.png`, "/returns-policy");
    await screenshotRoute(page, `${viewport.label}-account.png`, "/account");
    await screenshotRoute(page, `${viewport.label}-system.png`, "/system");
    await screenshotRoute(page, `${viewport.label}-science.png`, "/science");
    await screenshotRoute(page, `${viewport.label}-layering-guide.png`, "/layering-guide");
    await screenshotRoute(page, `${viewport.label}-stockists.png`, "/stockists");
    await screenshotRoute(page, `${viewport.label}-terms.png`, "/terms");
    await screenshotRoute(page, `${viewport.label}-protocol.png`, "/the-protocol");
    await screenshotRoute(page, `${viewport.label}-membership.png`, "/membership");
    await screenshotRoute(page, `${viewport.label}-faq.png`, "/faq");

    await page.goto(`${baseUrl}/products/dermashield`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /add to cart/i }).first().click();
    await page.getByRole("heading", { name: /your cart/i }).waitFor();
    await page.waitForFunction(() => {
      const drawer = document.getElementById("cart-drawer");
      if (!drawer) return false;
      const rect = drawer.getBoundingClientRect();
      return rect.width > Math.min(window.innerWidth * 0.7, 250)
        && rect.left >= -1
        && rect.right <= window.innerWidth + 1;
    }, { timeout: 5_000 });
    const drawerOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (drawerOverflow) throw new Error(`${viewport.label} cart drawer has horizontal page overflow`);
    await page.screenshot({ path: path.join(outputDir, `${viewport.label}-cart-drawer.png`), fullPage: false });
    results.push({ name: `${viewport.label}-cart-drawer.png`, url: "/products/dermashield", overflow: false });
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ baseUrl, outputDir, screenshots: results.length, results, paymentSubmitted: false, emailSubmitted: false }, null, 2));
