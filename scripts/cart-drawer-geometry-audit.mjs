import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outputDir = process.env.OUTPUT_DIR ?? "/tmp/reni-cart-drawer-geometry";
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const outcomes = [];
  for (const viewport of [{ label: "mobile-390", width: 390, height: 844, isMobile: true }, { label: "desktop-1440", width: 1440, height: 1000 }]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, isMobile: viewport.isMobile });
    await context.addInitScript(() => localStorage.setItem("reni_consent_v3", JSON.stringify({ essential: true, journeys: false, analytics: false, marketing: false, personalisation: false, version: "2026-09-22-journeys", timestamp: Date.now() })));
    const page = await context.newPage();
    await page.goto(`${baseUrl}/products/dermashield`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /add to cart/i }).first().click();
    const drawer = page.locator("#cart-drawer[data-state=open]");
    await drawer.waitFor();
    await page.waitForTimeout(600);
    const geometry = await drawer.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, width: r.width, clientWidth: document.documentElement.clientWidth, viewportWidth: window.innerWidth, bodyClientWidth: document.body.clientWidth };
    });
    if (geometry.left < -0.5 || geometry.right > geometry.clientWidth + 0.5) throw new Error(`${viewport.label} drawer exceeds visible client viewport: ${JSON.stringify(geometry)}`);
    if (viewport.label === "desktop-1440" && Math.abs(geometry.width - 432) > 2) throw new Error(`desktop drawer width changed unexpectedly: ${JSON.stringify(geometry)}`);
    await page.screenshot({ path: path.join(outputDir, `${viewport.label}-cart-drawer.png`), fullPage: false });
    outcomes.push({ label: viewport.label, geometry });
    await context.close();
  }
  console.log(JSON.stringify({ baseUrl, outcomes, checkoutStarted: false }, null, 2));
} finally { await browser.close(); }
